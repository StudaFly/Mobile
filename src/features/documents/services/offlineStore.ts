import { Directory, File, Paths } from 'expo-file-system';
import { getApiErrorStatus } from '@/core/api/errors';
import { secureCache } from '@/core/storage/secureCache';
import { STORAGE_KEYS } from '@/core/storage/storage.keys';
import { useAuthStore } from '@/features/auth';
import type { UserDocument } from '../types/document.types';
import { documentsService } from './documents.service';
import { OfflineIntegrityError, decryptOffline, encryptOffline, forgetOfflineKey, sha256Hex } from './offlineCrypto';

/**
 * Documents kept on this phone for offline use (US-22).
 * - Content: one encrypted file per document, named after its id only.
 * - Metadata (names, dates): in the encrypted cache, bound to the account that saved them.
 * Everything is wiped when the session ends on this phone.
 */
export interface OfflineEntry {
  document: UserDocument;
  savedAt: string;
}

interface OfflineIndex {
  ownerId: string;
  entries: Record<string, OfflineEntry>;
}

export class NotEnoughSpaceError extends Error {
  constructor() {
    super('Not enough space on the device');
    this.name = 'NotEnoughSpaceError';
  }
}

const DIRECTORY_NAME = 'offline-docs';
/** Kept free on the phone, on top of the file itself. */
const SPACE_MARGIN_BYTES = 50 * 1024 * 1024;
const PREVIEW_PREFIX = 'preview-';

const listeners = new Set<() => void>();
let snapshot: Record<string, OfflineEntry> | null = null;
let snapshotOwner: string | null = null;

function directory(): Directory {
  return new Directory(Paths.document, DIRECTORY_NAME);
}

function fileOf(documentId: string): File {
  return new File(directory(), `${documentId}.bin`);
}

function currentUserId(): string | null {
  return useAuthStore.getState().user?.id ?? null;
}

function readIndex(): OfflineIndex | null {
  return secureCache.getJSON<OfflineIndex>(STORAGE_KEYS.OFFLINE_DOCUMENTS);
}

/** Entries of the logged-in account only: another account's copies are never shown. */
function entries(): Record<string, OfflineEntry> {
  const index = readIndex();
  const userId = currentUserId();
  return index && userId && index.ownerId === userId ? index.entries : {};
}

function writeEntries(next: Record<string, OfflineEntry>): void {
  const userId = currentUserId();
  if (!userId) return;
  secureCache.setJSON(STORAGE_KEYS.OFFLINE_DOCUMENTS, { ownerId: userId, entries: next } satisfies OfflineIndex);
  snapshot = next;
  snapshotOwner = userId;
  listeners.forEach((listener) => listener());
}

export const offlineStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Stable reference between changes (useSyncExternalStore). */
  getEntries(): Record<string, OfflineEntry> {
    const userId = currentUserId();
    if (snapshot === null || snapshotOwner !== userId) {
      snapshot = entries();
      snapshotOwner = userId;
    }
    return snapshot;
  },

  has(documentId: string): boolean {
    return documentId in offlineStore.getEntries();
  },

  totalBytes(): number {
    return Object.values(offlineStore.getEntries()).reduce((n, e) => n + e.document.sizeBytes, 0);
  },

  /** Downloads, checks (SHA-256 announced by the API) and encrypts a copy on the phone. */
  async save(document: UserDocument): Promise<void> {
    if (Paths.availableDiskSpace < document.sizeBytes + SPACE_MARGIN_BYTES) throw new NotEnoughSpaceError();
    const plain = new Uint8Array(await documentsService.content(document.id));
    if (sha256Hex(plain) !== document.sha256) throw new OfflineIntegrityError();
    const sealed = await encryptOffline(document.id, plain);

    directory().create({ intermediates: true, idempotent: true });
    const file = fileOf(document.id);
    file.create({ overwrite: true });
    file.write(sealed);
    writeEntries({ ...offlineStore.getEntries(), [document.id]: { document, savedAt: new Date().toISOString() } });
  },

  /** The clear content, checked against its SHA-256: a damaged copy is dropped. */
  async read(documentId: string): Promise<Uint8Array> {
    const entry = offlineStore.getEntries()[documentId];
    const file = fileOf(documentId);
    if (!entry || !file.exists) throw new OfflineIntegrityError();
    try {
      const plain = await decryptOffline(documentId, await file.bytes());
      if (sha256Hex(plain) !== entry.document.sha256) throw new OfflineIntegrityError();
      return plain;
    } catch (error) {
      offlineStore.remove(documentId);
      throw error;
    }
  },

  remove(documentId: string): void {
    try {
      const file = fileOf(documentId);
      if (file.exists) file.delete();
    } finally {
      const rest = { ...offlineStore.getEntries() };
      delete rest[documentId];
      writeEntries(rest);
    }
  },

  /** Keeps the metadata in step after an edit made online. */
  updateMetadata(document: UserDocument): void {
    const current = offlineStore.getEntries();
    const entry = current[document.id];
    if (!entry) return;
    if (entry.document.sha256 !== document.sha256) return; // the content changed: sync re-downloads
    writeEntries({ ...current, [document.id]: { ...entry, document } });
  },

  /**
   * Online, after loading a mobility's documents: drops the copies deleted elsewhere (web),
   * refreshes the metadata and re-downloads a changed content. Copies of other mobilities
   * are checked one by one.
   */
  async sync(mobilityId: string, serverDocuments: UserDocument[]): Promise<void> {
    const byId = new Map(serverDocuments.map((d) => [d.id, d]));
    for (const entry of Object.values(offlineStore.getEntries())) {
      const local = entry.document;
      let remote: UserDocument | undefined;
      if (local.mobilityId === mobilityId) {
        remote = byId.get(local.id);
      } else {
        try {
          remote = await documentsService.get(local.id);
        } catch (error) {
          if (getApiErrorStatus(error) !== 404) continue; // offline or server error: keep it
        }
      }
      if (!remote) offlineStore.remove(local.id);
      else if (remote.sha256 !== local.sha256) await offlineStore.save(remote).catch(() => undefined);
      else if (remote.updatedAt !== local.updatedAt) offlineStore.updateMetadata(remote);
    }
  },

  /** End of session: files, metadata and key. Without the key, a leftover file is noise. */
  wipe(): void {
    try {
      const dir = directory();
      if (dir.exists) dir.delete();
    } catch {
      // Removed by the system already.
    }
    secureCache.delete(STORAGE_KEYS.OFFLINE_DOCUMENTS);
    snapshot = null;
    listeners.forEach((listener) => listener());
    void forgetOfflineKey().catch(() => undefined);
  },

  /** Decrypted previews left behind by a crash: deleted at startup. */
  purgePreviews(): void {
    try {
      for (const item of Paths.cache.list()) {
        if (item instanceof File && item.name.startsWith(PREVIEW_PREFIX)) item.delete();
      }
    } catch {
      // Nothing to clean.
    }
  },

  /** Tests only: forget the in-memory snapshot. */
  __reset(): void {
    snapshot = null;
    snapshotOwner = null;
  },
};

export { PREVIEW_PREFIX };
