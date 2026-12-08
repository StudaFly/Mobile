import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { env } from '@/core/config/env';

type AppleAuthenticationModule = typeof import('expo-apple-authentication');
type CryptoModule = typeof import('expo-crypto');

/** Rejection code of signInAsync when the user closes the Apple sheet. */
const APPLE_CANCELED_CODE = 'ERR_REQUEST_CANCELED';
const NONCE_BYTES = 32;

/** What the backend needs to verify the Apple identity (POST /auth/oauth/apple). */
export interface AppleCredential {
  idToken: string;
  authorizationCode: string;
  /** Raw nonce: Apple only received its SHA-256, now inside the identity token. */
  nonce: string;
  /** Shared by Apple on the very first authorization only. */
  firstName?: string;
  lastName?: string;
}

/** The user closed the Apple sheet: not an error worth showing. */
export class AppleSignInCancelledError extends Error {
  constructor() {
    super('Apple sign-in cancelled by the user');
    this.name = 'AppleSignInCancelledError';
  }
}

/** The running binary does not contain the native module (Expo Go, outdated dev build). */
class AppleSignInUnavailableError extends Error {
  constructor() {
    super(
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient
        ? "La connexion Apple n'est pas disponible dans Expo Go : lance l'app avec un build de développement (npx expo run:ios)."
        : "La connexion Apple n'est pas incluse dans ce build : recompile l'app (npx expo prebuild puis npx expo run:ios).",
    );
    this.name = 'AppleSignInUnavailableError';
  }
}

let modules: { apple: AppleAuthenticationModule; crypto: CryptoModule } | null = null;

/** Loaded on first use only: a static import crashes the app when the binary lacks them. */
function loadModules() {
  if (modules) return modules;
  try {
    modules = {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      apple: require('expo-apple-authentication') as AppleAuthenticationModule,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      crypto: require('expo-crypto') as CryptoModule,
    };
  } catch {
    throw new AppleSignInUnavailableError();
  }
  return modules;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isCancellation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === APPLE_CANCELED_CODE;
}

function toReadableError(err: unknown): Error {
  if (err instanceof AppleSignInCancelledError || err instanceof AppleSignInUnavailableError) return err;
  if (isCancellation(err)) return new AppleSignInCancelledError();
  return new Error('La connexion Apple a échoué. Réessaie.');
}

export const appleSignInService = {
  /** Sign in with Apple is native on iOS only (Android has no Apple sheet), and needs a paid Apple account. */
  isSupported(): boolean {
    return Platform.OS === 'ios' && !env.IOS_FREE_SIGNING;
  },

  /** Open the native Apple sheet and return what the backend verifies. */
  async getCredential(): Promise<AppleCredential> {
    try {
      const { apple, crypto } = loadModules();
      if (!(await apple.isAvailableAsync())) throw new AppleSignInUnavailableError();

      const nonce = toHex(crypto.getRandomBytes(NONCE_BYTES));
      const hashedNonce = await crypto.digestStringAsync(crypto.CryptoDigestAlgorithm.SHA256, nonce);
      const credential = await apple.signInAsync({
        requestedScopes: [
          apple.AppleAuthenticationScope.FULL_NAME,
          apple.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (!credential.identityToken || !credential.authorizationCode) {
        throw new Error('Apple did not return an identity token');
      }

      return {
        idToken: credential.identityToken,
        authorizationCode: credential.authorizationCode,
        nonce,
        firstName: credential.fullName?.givenName ?? undefined,
        lastName: credential.fullName?.familyName ?? undefined,
      };
    } catch (err) {
      throw toReadableError(err);
    }
  },
};

export function isAppleSignInCancelled(err: unknown): boolean {
  return err instanceof AppleSignInCancelledError;
}
