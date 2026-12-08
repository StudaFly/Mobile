import { createMMKV, type MMKV } from 'react-native-mmkv';
import * as SecureStore from 'expo-secure-store';
import { getRandomBytes } from 'expo-crypto';
import { STORAGE_KEYS } from './storage.keys';

/** Never synced to iCloud / another device, readable only once the phone was unlocked. */
export const DEVICE_ONLY: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** MMKV takes a 32-character string key for AES-256 (≈190 bits from this alphabet). */
const KEY_LENGTH = 32;

let instance: MMKV | null = null;

function encryptionKey(): string {
  const existing = SecureStore.getItem(STORAGE_KEYS.SECURE_CACHE_KEY, DEVICE_ONLY);
  if (existing) return existing;
  // 248 = largest multiple of 62 below 256: rejection sampling keeps the key uniform.
  let key = '';
  while (key.length < KEY_LENGTH) {
    for (const byte of getRandomBytes(64)) {
      if (byte < 248 && key.length < KEY_LENGTH) key += ALPHABET[byte % ALPHABET.length];
    }
  }
  SecureStore.setItem(STORAGE_KEYS.SECURE_CACHE_KEY, key, DEVICE_ONLY);
  return key;
}

function store(): MMKV {
  instance ??= createMMKV({ id: 'studafly-secure-cache', encryptionKey: encryptionKey(), encryptionType: 'AES-256' });
  return instance;
}

/**
 * Encrypted key-value cache for personal data needed offline (profile, documents metadata).
 * Unlike persistentStorage (plain MMKV, preferences only), its key lives in the keychain.
 */
export const secureCache = {
  getJSON<T>(key: string): T | null {
    const raw = store().getString(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  setJSON(key: string, value: unknown): void {
    store().set(key, JSON.stringify(value));
  },

  delete(key: string): void {
    store().remove(key);
  },

  /** Logout / account deletion: empties the cache and forgets its key. */
  clearAll(): void {
    try {
      store().clearAll();
    } catch {
      // Unreadable cache: forgetting its key below is enough.
    }
    instance = null;
    try {
      void SecureStore.deleteItemAsync(STORAGE_KEYS.SECURE_CACHE_KEY, DEVICE_ONLY).catch(() => undefined);
    } catch {
      // Keychain unavailable: nothing was stored.
    }
  },
};
