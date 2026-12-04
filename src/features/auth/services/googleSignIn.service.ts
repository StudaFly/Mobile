import Constants, { ExecutionEnvironment } from 'expo-constants';
import { env } from '@/core/config/env';

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

/** Android "DEVELOPER_ERROR": package name / SHA-1 not registered on the Google Cloud project. */
const ANDROID_DEVELOPER_ERROR = '10';

/** The user closed the Google sheet: not an error worth showing. */
export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Google sign-in cancelled by the user');
    this.name = 'GoogleSignInCancelledError';
  }
}

/** The running binary does not contain the native module (Expo Go, outdated dev build). */
class GoogleSignInUnavailableError extends Error {
  constructor() {
    super(
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient
        ? "La connexion Google n'est pas disponible dans Expo Go : lance l'app avec un build de développement (npx expo run:ios / run:android)."
        : "La connexion Google n'est pas incluse dans ce build : recompile l'app (npx expo prebuild puis npx expo run:ios / run:android).",
    );
    this.name = 'GoogleSignInUnavailableError';
  }
}

let sdk: GoogleSignInModule | null = null;

/**
 * Loads and configures the native module on first use only: a static import throws at app
 * startup (and crashes the whole app) when the binary does not contain it.
 */
function loadConfiguredSdk(): GoogleSignInModule {
  if (!env.GOOGLE_WEB_CLIENT_ID) {
    throw new Error('Google sign-in is not configured: GOOGLE_WEB_CLIENT_ID is missing');
  }
  if (sdk) return sdk;

  let loaded: GoogleSignInModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('@react-native-google-signin/google-signin') as GoogleSignInModule;
  } catch {
    throw new GoogleSignInUnavailableError();
  }

  loaded.GoogleSignin.configure({
    // The ID token is issued for the web client: that is the audience checked by the backend.
    webClientId: env.GOOGLE_WEB_CLIENT_ID,
    iosClientId: env.GOOGLE_IOS_CLIENT_ID || undefined,
  });
  sdk = loaded;
  return loaded;
}

function toReadableError(err: unknown): Error {
  if (err instanceof GoogleSignInCancelledError || err instanceof GoogleSignInUnavailableError) return err;
  if (sdk?.isErrorWithCode(err)) {
    switch (err.code) {
      case sdk.statusCodes.SIGN_IN_CANCELLED:
        return new GoogleSignInCancelledError();
      case sdk.statusCodes.IN_PROGRESS:
        return new Error('Une connexion Google est déjà en cours.');
      case sdk.statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return new Error('Les services Google Play sont indisponibles ou doivent être mis à jour.');
      case ANDROID_DEVELOPER_ERROR:
        return new Error('Connexion Google mal configurée pour cette application (empreinte SHA-1 / package).');
    }
  }
  return new Error('La connexion Google a échoué. Réessaie.');
}

export const googleSignInService = {
  /** Open the native Google account picker and return the ID token to send to the backend. */
  async getIdToken(): Promise<string> {
    try {
      // Inside the try so a missing config surfaces to the user as the generic French message.
      const { GoogleSignin, isCancelledResponse } = loadConfiguredSdk();
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response)) throw new GoogleSignInCancelledError();
      if (!response.data.idToken) throw new Error('Google did not return an ID token');
      return response.data.idToken;
    } catch (err) {
      throw toReadableError(err);
    }
  },

  /** Forget the Google account locally so the next sign-in shows the account picker again. */
  async signOut(): Promise<void> {
    if (!sdk) return;
    try {
      await sdk.GoogleSignin.signOut();
    } catch {
      // Nothing to sign out from.
    }
  },
};

export function isGoogleSignInCancelled(err: unknown): boolean {
  return err instanceof GoogleSignInCancelledError;
}
