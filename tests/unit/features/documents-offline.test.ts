import { createHash } from 'react-native-quick-crypto';
import * as SecureStore from 'expo-secure-store';
import { File, Paths } from 'expo-file-system';
import { AxiosError, AxiosHeaders } from 'axios';

jest.mock('../../../src/features/documents/services/documents.service', () => ({
  documentsService: { content: jest.fn(), get: jest.fn() },
}));

import { documentsService } from '../../../src/features/documents/services/documents.service';
import {
  OfflineIntegrityError,
  decryptOffline,
  encryptOffline,
  forgetOfflineKey,
} from '../../../src/features/documents/services/offlineCrypto';
import { NotEnoughSpaceError, offlineStore } from '../../../src/features/documents/services/offlineStore';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import { secureCache } from '../../../src/core/storage/secureCache';
import { STORAGE_KEYS } from '../../../src/core/storage/storage.keys';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';
import type { UserDocument } from '../../../src/features/documents/types/document.types';

const service = documentsService as unknown as Record<'content' | 'get', jest.Mock>;
const files = (File as unknown as { files: Map<string, Uint8Array> }).files;

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const asText = (data: Uint8Array) => String.fromCharCode(...data);
const PASSPORT = bytes('%PDF-1.7 passeport de Lucas');
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

const doc = (fields: Partial<UserDocument> = {}): UserDocument => ({
  id: 'doc-1',
  mobilityId: 'mob-1',
  checklistTaskId: null,
  displayName: 'Passeport',
  originalFilename: 'passeport.pdf',
  mimeType: 'application/pdf',
  sizeBytes: PASSPORT.length,
  sha256: sha(PASSPORT),
  category: 'identity',
  expiresAt: null,
  status: 'no_expiry',
  daysUntilExpiry: null,
  createdAt: '2027-01-15T10:00:00Z',
  updatedAt: '2027-01-15T10:00:00Z',
  ...fields,
});

const signIn = (id = 'u1') =>
  useAuthStore.getState().setUser({ id, accountType: 'student', role: 'student' } as AuthUser, 'token');

const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

beforeEach(() => {
  jest.clearAllMocks();
  files.clear();
  secureCache.clearAll();
  offlineStore.__reset();
  signIn();
  service.content.mockResolvedValue(buffer(PASSPORT));
});

describe('offline encryption', () => {
  it('round-trips with a random nonce, the key staying in the keychain', async () => {
    const a = await encryptOffline('doc-1', PASSPORT);
    const b = await encryptOffline('doc-1', PASSPORT);

    expect(asText(a)).not.toContain('passeport');
    expect(a).not.toEqual(b);
    expect(a.length).toBe(1 + 12 + PASSPORT.length + 16);
    expect(await decryptOffline('doc-1', a)).toEqual(PASSPORT);
    expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
    expect((SecureStore.setItemAsync as jest.Mock).mock.calls[0][2]).toEqual({
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  });

  it('refuses a modified file, another document or a forgotten key', async () => {
    const sealed = await encryptOffline('doc-1', PASSPORT);
    const tampered = Uint8Array.from(sealed);
    tampered[20] ^= 1;

    await expect(decryptOffline('doc-1', tampered)).rejects.toBeInstanceOf(OfflineIntegrityError);
    await expect(decryptOffline('doc-2', sealed)).rejects.toBeInstanceOf(OfflineIntegrityError);
    await expect(decryptOffline('doc-1', sealed.subarray(0, 10))).rejects.toBeInstanceOf(OfflineIntegrityError);

    await forgetOfflineKey();
    await expect(decryptOffline('doc-1', sealed)).rejects.toBeInstanceOf(OfflineIntegrityError);
  });
});

describe('offlineStore', () => {
  it('keeps an encrypted copy named after the id only, and reads it back', async () => {
    await offlineStore.save(doc());

    const [path, stored] = [...files.entries()][0];
    expect(path).toBe('file:///document/offline-docs/doc-1.bin');
    expect(asText(stored)).not.toContain('passeport');
    expect(offlineStore.has('doc-1')).toBe(true);
    expect(offlineStore.totalBytes()).toBe(PASSPORT.length);
    expect(await offlineStore.read('doc-1')).toEqual(PASSPORT);
  });

  it('checks the content against the SHA-256 given by the API', async () => {
    await expect(offlineStore.save(doc({ sha256: 'other' }))).rejects.toBeInstanceOf(OfflineIntegrityError);
    expect(offlineStore.has('doc-1')).toBe(false);
  });

  it('refuses when the phone is full', async () => {
    const paths = Paths as unknown as { availableDiskSpace: number };
    const space = paths.availableDiskSpace;
    paths.availableDiskSpace = 1000;
    await expect(offlineStore.save(doc())).rejects.toBeInstanceOf(NotEnoughSpaceError);
    paths.availableDiskSpace = space;
  });

  it('drops a damaged copy', async () => {
    await offlineStore.save(doc());
    const path = 'file:///document/offline-docs/doc-1.bin';
    files.get(path)![30] ^= 1;

    await expect(offlineStore.read('doc-1')).rejects.toBeInstanceOf(OfflineIntegrityError);
    expect(offlineStore.has('doc-1')).toBe(false);
    expect(files.has(path)).toBe(false);
  });

  it("never shows another account's copies", async () => {
    await offlineStore.save(doc());
    signIn('someone-else');
    expect(offlineStore.getEntries()).toEqual({});
    signIn('u1');
    expect(offlineStore.has('doc-1')).toBe(true);
  });

  it('notifies and keeps the metadata in step', async () => {
    const listener = jest.fn();
    const unsubscribe = offlineStore.subscribe(listener);
    await offlineStore.save(doc());

    offlineStore.updateMetadata(doc({ displayName: 'Passeport (renouvelé)' }));
    offlineStore.updateMetadata(doc({ id: 'unknown' }));
    offlineStore.updateMetadata(doc({ sha256: 'changed', displayName: 'ignored' }));

    expect(offlineStore.getEntries()['doc-1'].document.displayName).toBe('Passeport (renouvelé)');
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it('syncs with the server: deleted, changed, renamed, other mobility', async () => {
    const httpError = (status: number) =>
      new AxiosError('x', 'ERR', undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      });
    await offlineStore.save(doc({ id: 'deleted' }));
    await offlineStore.save(doc({ id: 'renamed' }));
    await offlineStore.save(doc({ id: 'changed' }));
    await offlineStore.save(doc({ id: 'gone-elsewhere', mobilityId: 'mob-2' }));
    await offlineStore.save(doc({ id: 'kept-elsewhere', mobilityId: 'mob-2' }));
    const visa = bytes('%PDF visa');
    service.content.mockResolvedValue(buffer(visa));
    service.get.mockImplementation((id: string) =>
      Promise.reject(id === 'gone-elsewhere' ? httpError(404) : new AxiosError('Network Error')),
    );

    await offlineStore.sync('mob-1', [
      doc({ id: 'renamed', displayName: 'Nouveau nom', updatedAt: '2027-02-01T00:00:00Z' }),
      doc({ id: 'changed', sha256: sha(visa), sizeBytes: visa.length }),
    ]);

    expect(Object.keys(offlineStore.getEntries()).sort()).toEqual(['changed', 'kept-elsewhere', 'renamed']);
    expect(offlineStore.getEntries().renamed.document.displayName).toBe('Nouveau nom');
    expect(await offlineStore.read('changed')).toEqual(visa);
  });

  it('wipes files, metadata and key at the end of the session', async () => {
    await offlineStore.save(doc());
    offlineStore.wipe();

    expect(files.size).toBe(0);
    expect(secureCache.getJSON(STORAGE_KEYS.OFFLINE_DOCUMENTS)).toBeNull();
    expect(offlineStore.getEntries()).toEqual({});
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(STORAGE_KEYS.OFFLINE_DOCUMENTS_KEY, expect.anything());
  });

  it('removes the decrypted previews left by a crash', () => {
    files.set('file:///cache/preview-doc-1-1.pdf', new Uint8Array(1));
    files.set('file:///cache/other.jpg', new Uint8Array(1));

    offlineStore.purgePreviews();

    expect([...files.keys()]).toEqual(['file:///cache/other.jpg']);
  });
});
