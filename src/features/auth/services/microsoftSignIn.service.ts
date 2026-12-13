import Constants, { ExecutionEnvironment } from 'expo-constants';
import { env } from '@/core/config/env';

type AuthSessionModule = typeof import('expo-auth-session');
type WebBrowserModule = typeof import('expo-web-browser');
type CryptoModule = typeof import('expo-crypto');

const MICROSOFT_SCOPES = ['openid', 'profile', 'email'];
/** Must be registered on the Entra ID app under "Mobile and desktop applications". */
const REDIRECT_SCHEME = 'studafly';
const REDIRECT_PATH = 'auth';
/** Authorization error returned when the user declines on the Microsoft consent page. */
const ACCESS_DENIED = 'access_denied';

/** The user closed the Microsoft page (or declined): not an error worth showing. */
export class MicrosoftSignInCancelledError extends Error {
  constructor() {
    super('Microsoft sign-in cancelled by the user');
    this.name = 'MicrosoftSignInCancelledError';
  }
}

class MicrosoftSignInNotConfiguredError extends Error {
  constructor() {
    super("La connexion Microsoft n'est pas configurée.");
    this.name = 'MicrosoftSignInNotConfiguredError';
  }
}

/** Another browser auth session is already open (double tap). */
class MicrosoftSignInInProgressError extends Error {
  constructor() {
    super('Une connexion Microsoft est déjà en cours.');
    this.name = 'MicrosoftSignInInProgressError';
  }
}

/** The running binary does not contain the native modules (outdated dev build). */
class MicrosoftSignInUnavailableError extends Error {
  constructor() {
    super(
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient
        ? "La connexion Microsoft n'est pas disponible dans Expo Go : lance l'app avec un build de développement (npx expo run:ios / run:android)."
        : "La connexion Microsoft n'est pas incluse dans ce build : recompile l'app (npx expo prebuild puis npx expo run:ios / run:android).",
    );
    this.name = 'MicrosoftSignInUnavailableError';
  }
}

let modules: { authSession: AuthSessionModule; webBrowser: WebBrowserModule; crypto: CryptoModule } | null = null;

/** Loaded on first use only: a static import crashes the app when the binary lacks them. */
function loadModules() {
  if (modules) return modules;
  try {
    modules = {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      authSession: require('expo-auth-session') as AuthSessionModule,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      webBrowser: require('expo-web-browser') as WebBrowserModule,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      crypto: require('expo-crypto') as CryptoModule,
    };
  } catch {
    throw new MicrosoftSignInUnavailableError();
  }
  return modules;
}

// Web only: closes the popup the browser opened for the sign-in (no-op on iOS / Android).
try {
  loadModules().webBrowser.maybeCompleteAuthSession();
} catch {
  // Native modules missing: getIdToken() explains how to fix it.
}

function discovery() {
  const base = `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/oauth2/v2.0`;
  return { authorizationEndpoint: `${base}/authorize`, tokenEndpoint: `${base}/token` };
}

/** "nonce" claim of the ID token (payload decoded without verification: the backend verifies it). */
function idTokenNonce(idToken: string): unknown {
  try {
    const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(globalThis.atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))).nonce;
  } catch {
    return undefined;
  }
}

function toReadableError(err: unknown): Error {
  if (
    err instanceof MicrosoftSignInCancelledError ||
    err instanceof MicrosoftSignInNotConfiguredError ||
    err instanceof MicrosoftSignInInProgressError ||
    err instanceof MicrosoftSignInUnavailableError
  ) {
    return err;
  }
  return new Error('La connexion Microsoft a échoué. Réessaie.');
}

export const microsoftSignInService = {
  /**
   * Open the Microsoft sign-in page in the system browser (Authorization Code + PKCE), exchange
   * the code on the device (public client, no secret) and return the ID token for the backend.
   */
  async getIdToken(): Promise<string> {
    try {
      if (!env.MICROSOFT_CLIENT_ID) throw new MicrosoftSignInNotConfiguredError();
      const { authSession, crypto } = loadModules();

      const redirectUri = authSession.makeRedirectUri({ scheme: REDIRECT_SCHEME, path: REDIRECT_PATH });
      const nonce = crypto.randomUUID();
      const endpoints = discovery();
      const request = new authSession.AuthRequest({
        clientId: env.MICROSOFT_CLIENT_ID,
        scopes: MICROSOFT_SCOPES,
        redirectUri,
        usePKCE: true,
        prompt: authSession.Prompt.SelectAccount,
        extraParams: { nonce },
      });

      const result = await request.promptAsync(endpoints);
      if (result.type === 'cancel' || result.type === 'dismiss') throw new MicrosoftSignInCancelledError();
      if (result.type === 'locked') throw new MicrosoftSignInInProgressError();
      if (result.type === 'error' && result.error?.code === ACCESS_DENIED) throw new MicrosoftSignInCancelledError();
      if (result.type !== 'success' || !result.params.code) throw new Error('Microsoft sign-in did not succeed');

      const tokens = await authSession.exchangeCodeAsync(
        {
          clientId: env.MICROSOFT_CLIENT_ID,
          code: result.params.code,
          redirectUri,
          scopes: MICROSOFT_SCOPES,
          extraParams: { code_verifier: request.codeVerifier ?? '' },
        },
        endpoints,
      );
      if (!tokens.idToken) throw new Error('Microsoft did not return an ID token');
      // The ID token must answer this very request (replay protection).
      if (idTokenNonce(tokens.idToken) !== nonce) throw new Error('Microsoft ID token nonce mismatch');
      return tokens.idToken;
    } catch (err) {
      throw toReadableError(err);
    }
  },
};

export function isMicrosoftSignInCancelled(err: unknown): boolean {
  return err instanceof MicrosoftSignInCancelledError;
}
