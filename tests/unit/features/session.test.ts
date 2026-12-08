jest.mock('../../../src/features/auth/services/auth.service', () => ({
  authService: { logout: jest.fn() },
}));

import { queryClient } from '../../../src/core/api/queryClient';
import { authService } from '../../../src/features/auth/services/auth.service';
import { clearLocalSession, logout, onBeforeLogout, onClearSession } from '../../../src/features/auth/session';
import { loadSessionSnapshot, saveSessionSnapshot } from '../../../src/features/auth/offlineSession';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';

const user: AuthUser = {
  id: 'u1',
  email: 'lucas@studafly.com',
  name: 'Lucas',
  role: 'student',
  accountType: 'student',
  orgRole: null,
  organization: null,
  premium: { active: false, source: null, until: null },
  mfaEnabled: false,
  institutionId: null,
  isPremium: false,
  emailVerified: false,
  oauthProvider: null,
  avatarEmoji: null,
  phone: null,
  enableNotifications: true,
  locale: null,
  createdAt: '2026-09-30',
};

function signIn() {
  useAuthStore.getState().setUser(user, 'token');
  useMobilityStore.getState().setActiveMobilityId('m1');
  queryClient.setQueryData(['checklist', 'm1'], [{ id: 't1' }]);
}

describe('session', () => {
  beforeEach(() => jest.clearAllMocks());

  it('clearLocalSession forgets the user, the active mobility and cached queries', () => {
    signIn();
    clearLocalSession();

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useMobilityStore.getState().activeMobilityId).toBeNull();
    expect(queryClient.getQueryData(['checklist', 'm1'])).toBeUndefined();
  });

  it('logout revokes the session server-side then clears it locally', async () => {
    signIn();
    (authService.logout as jest.Mock).mockResolvedValue(undefined);

    await logout();

    expect(authService.logout).toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('logout still clears the local session when the API call fails', async () => {
    signIn();
    (authService.logout as jest.Mock).mockRejectedValue(new Error('offline'));

    await logout();

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('logout runs the registered hooks while still authenticated, even if one fails', async () => {
    signIn();
    (authService.logout as jest.Mock).mockResolvedValue(undefined);
    const calls: string[] = [];
    const removeOk = onBeforeLogout(async () => {
      calls.push(useAuthStore.getState().isAuthenticated ? 'hook while signed in' : 'hook too late');
    });
    const removeFailing = onBeforeLogout(() => Promise.reject(new Error('offline')));
    (authService.logout as jest.Mock).mockImplementation(async () => {
      calls.push('api logout');
    });

    await logout();

    expect(calls).toEqual(['hook while signed in', 'api logout']);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    removeOk();
    removeFailing();
    calls.length = 0;
    signIn();
    await logout();
    expect(calls).toEqual(['api logout']);
  });

  it('runs the clear-session hooks (even after a failing one) and empties the encrypted cache', () => {
    signIn();
    saveSessionSnapshot(user, 'm1');
    const calls: string[] = [];
    const removeFailing = onClearSession(() => {
      throw new Error('boom');
    });
    const removeOk = onClearSession(() => calls.push('wiped'));

    clearLocalSession();

    expect(calls).toEqual(['wiped']);
    expect(loadSessionSnapshot()).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    removeOk();
    removeFailing();
    clearLocalSession();
    expect(calls).toEqual(['wiped']);
  });

  it('keeps the last profile for an offline start', () => {
    saveSessionSnapshot(user, 'm1');
    expect(loadSessionSnapshot()).toEqual({ user, activeMobilityId: 'm1' });
  });
});
