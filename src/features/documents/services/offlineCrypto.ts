import * as SecureStore from 'expo-secure-store';
import QuickCrypto, { createCipheriv, createDecipheriv, createHash, randomBytes } from 'react-native-quick-crypto';
import { DEVICE_ONLY } from '@/core/storage/secureCache';
import { STORAGE_KEYS } from '@/core/storage/storage.keys';

/**
 * Offline copies: AES-256-GCM (native OpenSSL through react-native-quick-crypto), one random
 * 96-bit nonce per file, the document id bound as associated data (a file cannot be swapped
 * for another one). Layout: version (1 byte) | nonce (12) | ciphertext | tag (16).
 * The key never leaves this phone's keychain (no iCloud / backup, readable once unlocked).
 */
const VERSION = 1;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const { Buffer } = QuickCrypto;

export class OfflineIntegrityError extends Error {
  constructor() {
    super('Offline copy is corrupted or was tampered with');
    this.name = 'OfflineIntegrityError';
  }
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

function fromBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'));
}

async function deviceKey(): Promise<Uint8Array> {
  const stored = await SecureStore.getItemAsync(STORAGE_KEYS.OFFLINE_DOCUMENTS_KEY, DEVICE_ONLY);
  if (stored) return fromBase64(stored);
  const key = new Uint8Array(randomBytes(KEY_BYTES));
  await SecureStore.setItemAsync(STORAGE_KEYS.OFFLINE_DOCUMENTS_KEY, toBase64(key), DEVICE_ONLY);
  return key;
}

/** Forgets the key: every offline copy left on disk becomes unreadable (crypto-shredding). */
export async function forgetOfflineKey(): Promise<void> {
  await SecureStore.deleteItemAsync(STORAGE_KEYS.OFFLINE_DOCUMENTS_KEY, DEVICE_ONLY);
}

function associatedData(documentId: string) {
  return Buffer.from(`studafly:offline:v${VERSION}:${documentId}`, 'utf8');
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function sha256Hex(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

export async function encryptOffline(documentId: string, plain: Uint8Array): Promise<Uint8Array> {
  const key = await deviceKey();
  const nonce = new Uint8Array(randomBytes(NONCE_BYTES));
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(associatedData(documentId));
  const body = concat(new Uint8Array(cipher.update(plain)), new Uint8Array(cipher.final()));
  return concat(Uint8Array.of(VERSION), nonce, body, new Uint8Array(cipher.getAuthTag()));
}

export async function decryptOffline(documentId: string, sealed: Uint8Array): Promise<Uint8Array> {
  if (sealed.length < 1 + NONCE_BYTES + TAG_BYTES || sealed[0] !== VERSION) throw new OfflineIntegrityError();
  const key = await deviceKey();
  const nonce = sealed.subarray(1, 1 + NONCE_BYTES);
  const body = sealed.subarray(1 + NONCE_BYTES, sealed.length - TAG_BYTES);
  const tag = sealed.subarray(sealed.length - TAG_BYTES);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAAD(associatedData(documentId));
    decipher.setAuthTag(Buffer.from(tag));
    return concat(new Uint8Array(decipher.update(body)), new Uint8Array(decipher.final()));
  } catch {
    throw new OfflineIntegrityError();
  }
}
