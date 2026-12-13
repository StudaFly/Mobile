import { NativeModules } from 'react-native';
import Constants from 'expo-constants';

export type ApiUrlSource = 'app-config' | 'env' | 'metro-host' | 'localhost';

interface Env {
  BASE_URL: string;
  BASE_URL_SOURCE: ApiUrlSource;
  /** "Web application" OAuth client: audience of the ID tokens checked by the backend. */
  GOOGLE_WEB_CLIENT_ID: string;
  /** "iOS" OAuth client (Android identifies the app by package name + SHA-1). */
  GOOGLE_IOS_CLIENT_ID: string;
  /** Application (client) ID of the Entra ID app registration: audience checked by the backend. */
  MICROSOFT_CLIENT_ID: string;
  /** "common": work/school accounts of any tenant + personal Microsoft accounts. */
  MICROSOFT_TENANT_ID: string;
  WEB_URL: string;
  /** Build signed with a free Apple account: no Sign in with Apple, no push. */
  IOS_FREE_SIGNING: boolean;
}

const API_PORT = 8080;
const API_PREFIX = '/api/v1';

const isTunnelHost = (host: string) => host.endsWith('.exp.direct') || host.includes('ngrok');

/**
 * Host the JS bundle was downloaded from (development build on a device): Expo only sets
 * `hostUri` under Expo Go, but a dev build still loads its bundle from Metro on the dev machine.
 */
function bundleHost(): string | undefined {
  const sourceCode = NativeModules.SourceCode as
    | { scriptURL?: string; getConstants?: () => { scriptURL?: string } }
    | undefined;
  const scriptURL = sourceCode?.getConstants?.().scriptURL ?? sourceCode?.scriptURL;
  return scriptURL?.match(/^https?:\/\/([^/:?#]+)/)?.[1];
}

export function resolveApiUrl(): { url: string; source: ApiUrlSource } {
  const fromConfig = Constants.expoConfig?.extra?.BASE_URL as string | undefined;
  if (fromConfig) return { url: fromConfig, source: 'app-config' };

  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return { url: fromEnv, source: 'env' };

  const devHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? bundleHost();
  if (devHost && !isTunnelHost(devHost)) {
    return { url: `http://${devHost}:${API_PORT}${API_PREFIX}`, source: 'metro-host' };
  }

  return { url: `http://localhost:${API_PORT}${API_PREFIX}`, source: 'localhost' };
}

const resolved = resolveApiUrl();

export const env: Env = {
  BASE_URL: resolved.url,
  BASE_URL_SOURCE: resolved.source,
  GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  MICROSOFT_CLIENT_ID: process.env.EXPO_PUBLIC_MICROSOFT_CLIENT_ID ?? '',
  MICROSOFT_TENANT_ID: process.env.EXPO_PUBLIC_MICROSOFT_TENANT_ID || 'common',
  WEB_URL: process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:5173',
  IOS_FREE_SIGNING: process.env.EXPO_PUBLIC_IOS_FREE_SIGNING === 'true',
};
