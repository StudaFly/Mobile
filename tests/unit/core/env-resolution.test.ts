const mockExpoConfig: { extra?: Record<string, string>; hostUri?: string } = {};
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockExpoConfig;
    },
  },
}));

import { NativeModules } from 'react-native';
import { resolveApiUrl } from '../../../src/core/config/env';

describe('resolveApiUrl', () => {
  const originalEnv = process.env.EXPO_PUBLIC_API_URL;
  // React Native's jest mock (scriptURL: null). Never leave SourceCode undefined: Expo
  // lazily resolves it (TurboModuleRegistry.getEnforcing) when Jest walks the globals,
  // which crashes the whole suite.
  const originalSourceCode: unknown = NativeModules.SourceCode;

  beforeEach(() => {
    delete mockExpoConfig.extra;
    delete mockExpoConfig.hostUri;
    delete process.env.EXPO_PUBLIC_API_URL;
    NativeModules.SourceCode = originalSourceCode;
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_API_URL = originalEnv;
    NativeModules.SourceCode = originalSourceCode;
  });

  it('prefers extra.BASE_URL from the app config', () => {
    mockExpoConfig.extra = { BASE_URL: 'https://api.studafly.com/api/v1' };
    process.env.EXPO_PUBLIC_API_URL = 'http://ignored';
    expect(resolveApiUrl().url).toBe('https://api.studafly.com/api/v1');
  });

  it('then uses EXPO_PUBLIC_API_URL', () => {
    process.env.EXPO_PUBLIC_API_URL = 'http://10.0.2.2:8080/api/v1';
    mockExpoConfig.hostUri = '192.168.1.20:8081';
    expect(resolveApiUrl().url).toBe('http://10.0.2.2:8080/api/v1');
  });

  it('then targets the machine running Metro in development', () => {
    mockExpoConfig.hostUri = '192.168.1.20:8081';
    expect(resolveApiUrl().url).toBe('http://192.168.1.20:8080/api/v1');
  });

  it('targets the host the bundle came from in a development build (no hostUri)', () => {
    NativeModules.SourceCode = {
      getConstants: () => ({ scriptURL: 'http://10.50.6.25:8081/.expo/.virtual-metro-entry.bundle?platform=ios' }),
    };
    expect(resolveApiUrl()).toEqual({ url: 'http://10.50.6.25:8080/api/v1', source: 'metro-host' });
  });

  it('ignores a bundle embedded in the app (file URL)', () => {
    NativeModules.SourceCode = { getConstants: () => ({ scriptURL: 'file:///var/containers/main.jsbundle' }) };
    expect(resolveApiUrl().source).toBe('localhost');
  });

  it('falls back to localhost', () => {
    expect(resolveApiUrl()).toEqual({ url: 'http://localhost:8080/api/v1', source: 'localhost' });
  });

  it('never derives the API from an Expo tunnel host (the API is not there)', () => {
    mockExpoConfig.hostUri = 'abc-anonymous-8081.exp.direct:80';
    expect(resolveApiUrl().source).toBe('localhost');
  });

  it('uses the URL given by `pnpm start:tunnel` in tunnel mode', () => {
    mockExpoConfig.hostUri = 'abc-anonymous-8081.exp.direct:80';
    process.env.EXPO_PUBLIC_API_URL = 'https://1234.ngrok-free.app/api/v1';
    expect(resolveApiUrl()).toEqual({ url: 'https://1234.ngrok-free.app/api/v1', source: 'env' });
  });
});
