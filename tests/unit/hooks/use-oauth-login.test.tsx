import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('../../../src/features/auth/services/auth.service', () => ({
  authService: { oauthLogin: jest.fn() },
}));
jest.mock('../../../src/features/auth/services/googleSignIn.service', () => ({
  googleSignInService: { getIdToken: jest.fn(), signOut: jest.fn() },
  isGoogleSignInCancelled: jest.fn(() => false),
}));
jest.mock('../../../src/features/auth/services/appleSignIn.service', () => ({
  appleSignInService: { getCredential: jest.fn(), isSupported: jest.fn(() => true) },
  isAppleSignInCancelled: jest.fn(() => false),
}));
jest.mock('../../../src/features/auth/services/microsoftSignIn.service', () => {
  class MicrosoftSignInCancelledError extends Error {}
  return {
    MicrosoftSignInCancelledError,
    microsoftSignInService: { getIdToken: jest.fn() },
    isMicrosoftSignInCancelled: (err: unknown) => err instanceof MicrosoftSignInCancelledError,
  };
});

import { AxiosError, AxiosHeaders } from 'axios';
import * as SecureStore from 'expo-secure-store';
import {
  MICROSOFT_EMAIL_NOT_VERIFIED_MESSAGE,
  isOAuthSignInCancelled,
  useOAuthLogin,
} from '../../../src/features/auth/hooks/useLogin';
import { authService } from '../../../src/features/auth/services/auth.service';
import { googleSignInService } from '../../../src/features/auth/services/googleSignIn.service';
import { appleSignInService } from '../../../src/features/auth/services/appleSignIn.service';
import {
  MicrosoftSignInCancelledError,
  microsoftSignInService,
} from '../../../src/features/auth/services/microsoftSignIn.service';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';

const user: AuthUser = {
  id: 'u1',
  email: 'lucas@gmail.com',
  name: 'Lucas Martin',
  role: 'student',
  accountType: 'student',
  orgRole: null,
  organization: null,
  premium: { active: false, source: null, until: null },
  mfaEnabled: false,
  institutionId: null,
  isPremium: false,
  emailVerified: true,
  oauthProvider: 'google',
  avatarEmoji: null,
  phone: null,
  enableNotifications: true,
  locale: null,
  createdAt: '2026-11-04',
};

const mockGetIdToken = googleSignInService.getIdToken as jest.Mock;
const mockOAuthLogin = authService.oauthLogin as jest.Mock;
const mockGetAppleCredential = appleSignInService.getCredential as jest.Mock;
const appleCredential = { idToken: 'apple-id-token', authorizationCode: 'apple-code', nonce: 'raw-nonce' };
const mockGetMicrosoftIdToken = microsoftSignInService.getIdToken as jest.Mock;

function apiError(status: number, code: string, message: string) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(String(status), 'ERR', config, null, {
    data: { error: { code, message } },
    status,
    statusText: '',
    headers: {},
    config,
  });
}

function renderOAuthLogin() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return renderHook(() => useOAuthLogin(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

describe('useOAuthLogin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.getState().clearAuth();
    mockGetIdToken.mockResolvedValue('google-id-token');
  });

  it('signs an existing Google user straight into the app', async () => {
    mockOAuthLogin.mockResolvedValue({ user, accessToken: 'a', refreshToken: 'r', isNewUser: false });
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('google');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockOAuthLogin).toHaveBeenCalledWith({ provider: 'google', idToken: 'google-id-token' });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), 'a');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), 'r');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.id).toBe('u1');
  });

  it('keeps a new Google user pending for the onboarding', async () => {
    mockOAuthLogin.mockResolvedValue({ user, accessToken: 'a', refreshToken: 'r', isNewUser: true });
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('google');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.pendingUser?.id).toBe('u1');
    expect(state.pendingToken).toBe('a');
  });

  it('does not call the API when the Google sign-in fails', async () => {
    mockGetIdToken.mockRejectedValue(new Error('La connexion Google a échoué. Réessaie.'));
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('google');
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(mockOAuthLogin).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('sends the Apple credential and keeps a new Apple user pending', async () => {
    mockGetAppleCredential.mockResolvedValue(appleCredential);
    mockOAuthLogin.mockResolvedValue({ user, accessToken: 'a', refreshToken: 'r', isNewUser: true });
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('apple');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockOAuthLogin).toHaveBeenCalledWith({ provider: 'apple', ...appleCredential });
    expect(mockGetIdToken).not.toHaveBeenCalled();
    expect(useAuthStore.getState().pendingUser?.id).toBe('u1');
  });

  it('does not call the API when the Apple sign-in fails', async () => {
    mockGetAppleCredential.mockRejectedValue(new Error('La connexion Apple a échoué. Réessaie.'));
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('apple');
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(mockOAuthLogin).not.toHaveBeenCalled();
  });

  it('sends the Microsoft ID token and signs an existing user into the app', async () => {
    mockGetMicrosoftIdToken.mockResolvedValue('microsoft-id-token');
    mockOAuthLogin.mockResolvedValue({ user, accessToken: 'a', refreshToken: 'r', isNewUser: false });
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('microsoft');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockOAuthLogin).toHaveBeenCalledWith({ provider: 'microsoft', idToken: 'microsoft-id-token' });
    expect(mockGetIdToken).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('keeps a new Microsoft user pending for the onboarding', async () => {
    mockGetMicrosoftIdToken.mockResolvedValue('microsoft-id-token');
    mockOAuthLogin.mockResolvedValue({ user, accessToken: 'a', refreshToken: 'r', isNewUser: true });
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('microsoft');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.pendingUser?.id).toBe('u1');
  });

  it('treats a closed Microsoft page as a silent cancellation', async () => {
    mockGetMicrosoftIdToken.mockRejectedValue(new MicrosoftSignInCancelledError());
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('microsoft');
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    // The screens hide cancelled sign-ins.
    expect(isOAuthSignInCancelled(result.current.error)).toBe(true);
    expect(mockOAuthLogin).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('explains a school account whose email is not verified', async () => {
    mockGetMicrosoftIdToken.mockResolvedValue('microsoft-id-token');
    mockOAuthLogin.mockRejectedValue(
      apiError(401, 'OAUTH_EMAIL_NOT_VERIFIED', 'The email address of this Microsoft account is not verified'),
    );
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('microsoft');
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe(MICROSOFT_EMAIL_NOT_VERIFIED_MESSAGE);
    expect(MICROSOFT_EMAIL_NOT_VERIFIED_MESSAGE).toContain('compte scolaire');
    expect(isOAuthSignInCancelled(result.current.error)).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('passes other Microsoft API errors through', async () => {
    const error = apiError(401, 'UNAUTHORIZED', 'Invalid Microsoft token');
    mockGetMicrosoftIdToken.mockResolvedValue('microsoft-id-token');
    mockOAuthLogin.mockRejectedValue(error);
    const { result } = renderOAuthLogin();

    await act(async () => {
      result.current.mutate('microsoft');
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toBe(error);
  });
});
