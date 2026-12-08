export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_PREFERENCES: 'user_preferences',
  OFFLINE_DOCUMENTS: 'offline_documents',
  ACTIVE_MOBILITY_ID: 'active_mobility_id',
  PUSH_TOKEN: 'push_token',
  /** Keychain: key of the encrypted MMKV cache (personal data kept for offline use). */
  SECURE_CACHE_KEY: 'secure_cache_key',
  /** Keychain: AES-256 key of the offline copies of the documents. */
  OFFLINE_DOCUMENTS_KEY: 'offline_documents_key',
  /** Encrypted cache: last known profile, to open the app without network. */
  SESSION_SNAPSHOT: 'session_snapshot',
  /** Preference: Face ID / fingerprint lock of the documents space. */
  DOCUMENTS_LOCK_ENABLED: 'documents_lock_enabled',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
