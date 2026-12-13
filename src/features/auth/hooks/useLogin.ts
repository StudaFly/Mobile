import { useMutation } from '@tanstack/react-query';
import { authService, type AuthResponse } from '../services/auth.service';
import { appleSignInService, isAppleSignInCancelled } from '../services/appleSignIn.service';
import { googleSignInService, isGoogleSignInCancelled } from '../services/googleSignIn.service';
import { isMicrosoftSignInCancelled, microsoftSignInService } from '../services/microsoftSignIn.service';
import { useAuthStore } from '../store/auth.store';
import { OAuthProvider } from '../types/auth.types';
import { getApiErrorCode } from '@/core/api/errors';
import { secureStorage } from '@/core/storage/secureStorage';

export function useLogin() {
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: authService.login,
    onSuccess: async ({ user, accessToken, refreshToken }) => {
      await secureStorage.setToken(accessToken);
      await secureStorage.setRefreshToken(refreshToken);
      setUser(user, accessToken);
    },
  });
}

/** School (Entra ID) account whose email domain is not verified: the backend refuses it. */
export const MICROSOFT_EMAIL_NOT_VERIFIED_MESSAGE =
  "L'email de ton compte scolaire n'est pas vérifié. Utilise un compte Microsoft personnel ou une autre méthode de connexion.";

async function microsoftOAuthLogin(): Promise<AuthResponse> {
  const idToken = await microsoftSignInService.getIdToken();
  try {
    return await authService.oauthLogin({ provider: 'microsoft', idToken });
  } catch (err) {
    if (getApiErrorCode(err) === 'OAUTH_EMAIL_NOT_VERIFIED') {
      throw new Error(MICROSOFT_EMAIL_NOT_VERIFIED_MESSAGE, { cause: err });
    }
    throw err;
  }
}

async function oauthSignIn(provider: OAuthProvider): Promise<AuthResponse> {
  switch (provider) {
    case 'google':
      return authService.oauthLogin({ provider, idToken: await googleSignInService.getIdToken() });
    case 'apple':
      return authService.oauthLogin({ provider, ...(await appleSignInService.getCredential()) });
    case 'microsoft':
      return microsoftOAuthLogin();
  }
}

/** Providers offered on this device: Sign in with Apple is native on iOS only. */
export const AVAILABLE_OAUTH_PROVIDERS: OAuthProvider[] = (['google', 'apple', 'microsoft'] as const).filter(
  (provider) => provider !== 'apple' || appleSignInService.isSupported(),
);

/** The user closed the provider's sheet: nothing to show. */
export function isOAuthSignInCancelled(err: unknown): boolean {
  return isGoogleSignInCancelled(err) || isAppleSignInCancelled(err) || isMicrosoftSignInCancelled(err);
}

/**
 * Sign in with a provider. An existing user enters the app right away; a new one
 * stays in the auth stack (pending) to go through CreateProfile → Onboarding.
 */
export function useOAuthLogin() {
  const setUser = useAuthStore((s) => s.setUser);
  const setPendingAuth = useAuthStore((s) => s.setPendingAuth);
  return useMutation({
    mutationFn: oauthSignIn,
    onSuccess: async ({ user, accessToken, refreshToken, isNewUser }) => {
      await secureStorage.setToken(accessToken);
      await secureStorage.setRefreshToken(refreshToken);
      if (isNewUser) setPendingAuth(user, accessToken);
      else setUser(user, accessToken);
    },
  });
}

export function useRegister() {
  const setPendingAuth = useAuthStore((s) => s.setPendingAuth);
  return useMutation({
    mutationFn: authService.register,
    onSuccess: async ({ user, accessToken, refreshToken }) => {
      await secureStorage.setToken(accessToken);
      await secureStorage.setRefreshToken(refreshToken);
      setPendingAuth(user, accessToken);
    },
  });
}
