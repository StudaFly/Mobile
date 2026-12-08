import { queryClient } from '@/core/api/queryClient';
import { secureCache } from '@/core/storage/secureCache';
import { useMobilityStore } from '@/features/mobility';
import { authService } from './services/auth.service';
import { googleSignInService } from './services/googleSignIn.service';
import { useAuthStore } from './store/auth.store';

type BeforeLogoutHook = () => Promise<void>;

const beforeLogoutHooks = new Set<BeforeLogoutHook>();

/**
 * Runs `hook` on logout while the session is still valid (e.g. the notifications feature
 * detaches the push token). Lets other features clean up without auth depending on them.
 * Returns a function that removes the hook.
 */
export function onBeforeLogout(hook: BeforeLogoutHook): () => void {
  beforeLogoutHooks.add(hook);
  return () => beforeLogoutHooks.delete(hook);
}

type ClearSessionHook = () => void;

const clearSessionHooks = new Set<ClearSessionHook>();

/**
 * Runs `hook` whenever the session ends on this phone: logout, expired session, deleted
 * account (e.g. the documents feature wipes its offline copies). Returns its remover.
 */
export function onClearSession(hook: ClearSessionHook): () => void {
  clearSessionHooks.add(hook);
  return () => clearSessionHooks.delete(hook);
}

export function clearLocalSession(): void {
  clearSessionHooks.forEach((hook) => {
    try {
      hook();
    } catch {
      // A cleanup failure must never keep the session open.
    }
  });
  secureCache.clearAll();
  void googleSignInService.signOut();
  useAuthStore.getState().clearAuth();
  useMobilityStore.getState().reset();
  queryClient.clear();
}

export async function logout(): Promise<void> {
  // While still authenticated, so the next account on this phone doesn't get our pushes.
  await Promise.all([...beforeLogoutHooks].map((hook) => hook().catch(() => undefined)));
  try {
    await authService.logout();
  } catch {
    // Already expired or offline: the refresh token expires server-side anyway.
  }
  clearLocalSession();
}
