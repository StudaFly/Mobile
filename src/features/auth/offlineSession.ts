import { secureCache } from '@/core/storage/secureCache';
import { STORAGE_KEYS } from '@/core/storage/storage.keys';
import type { AuthUser } from './types/auth.types';

export interface SessionSnapshot {
  user: AuthUser;
  activeMobilityId: string | null;
}

/** Remembers the profile (encrypted cache) so the app opens without network, e.g. at a
 * border to show a passport kept offline. Wiped with the session. */
export function saveSessionSnapshot(user: AuthUser, activeMobilityId: string | null): void {
  try {
    secureCache.setJSON(STORAGE_KEYS.SESSION_SNAPSHOT, { user, activeMobilityId } satisfies SessionSnapshot);
  } catch {
    // Offline start simply unavailable.
  }
}

export function loadSessionSnapshot(): SessionSnapshot | null {
  try {
    return secureCache.getJSON<SessionSnapshot>(STORAGE_KEYS.SESSION_SNAPSHOT);
  } catch {
    return null;
  }
}
