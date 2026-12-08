import { AppState, type AppStateStatus } from 'react-native';
import { create } from 'zustand';
import { persistentStorage } from '@/core/storage/persistentStorage';
import { STORAGE_KEYS } from '@/core/storage/storage.keys';
import { authenticate, lockCapability, type LockCapability } from '../services/biometrics';

/** Back from the background after this delay: the documents lock again. */
export const RELOCK_AFTER_MS = 60_000;

interface DocumentsLockState {
  /** Preference, on by default. */
  enabled: boolean;
  unlocked: boolean;
  capability: LockCapability | null;
  checkCapability: () => Promise<void>;
  unlock: () => Promise<boolean>;
  lock: () => void;
  setEnabled: (enabled: boolean) => Promise<boolean>;
}

export const useDocumentsLock = create<DocumentsLockState>((set, get) => ({
  enabled: persistentStorage.getBoolean(STORAGE_KEYS.DOCUMENTS_LOCK_ENABLED) ?? true,
  unlocked: false,
  capability: null,

  checkCapability: async () => {
    set({ capability: await lockCapability() });
  },

  unlock: async () => {
    const ok = await authenticate('Déverrouiller tes documents').catch(() => false);
    if (ok) set({ unlocked: true });
    return ok;
  },

  lock: () => set({ unlocked: false }),

  /** Turning the lock off asks for the biometry first: a borrowed phone cannot do it. */
  setEnabled: async (enabled) => {
    if (!enabled && get().capability?.available) {
      const ok = await authenticate('Désactiver le verrouillage des documents').catch(() => false);
      if (!ok) return false;
    }
    persistentStorage.setBoolean(STORAGE_KEYS.DOCUMENTS_LOCK_ENABLED, enabled);
    set({ enabled, unlocked: enabled ? get().unlocked : true });
    return true;
  },
}));

/** The lock applies only when it is on and the phone has a biometry or a code. */
export function isLockActive(state: Pick<DocumentsLockState, 'enabled' | 'capability'>): boolean {
  return state.enabled && !!state.capability?.available;
}

let watching = false;
let backgroundSince: number | null = null;

/** Locks again after a while in the background (app switcher, phone handed over…). */
export function watchAppState(): void {
  if (watching) return;
  watching = true;
  AppState.addEventListener('change', (status: AppStateStatus) => {
    if (status === 'background') {
      backgroundSince = Date.now();
    } else if (status === 'active' && backgroundSince !== null) {
      if (Date.now() - backgroundSince >= RELOCK_AFTER_MS) useDocumentsLock.getState().lock();
      backgroundSince = null;
    }
  });
}

/** End of session. */
export function resetDocumentsLock(): void {
  useDocumentsLock.setState({ unlocked: false });
}
