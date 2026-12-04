// Global test setup
import { notifyManager } from '@tanstack/react-query';
import { configure } from '@testing-library/react-native';

// findBy* / waitFor: 1 s by default. On a cold CI runner (coverage, empty cache) the first
// render of a screen can take longer than that.
configure({ asyncUtilTimeout: 5000 });

// Make TanStack Query notify synchronously so state updates don't fire
// in a deferred setTimeout outside React's act() boundary.
notifyManager.setScheduler((cb) => cb());

// Suppress known React 19 + react-test-renderer + TanStack Query cosmetic warnings.
// These fire when the notifyManager batch runs synchronously inside/outside act()
// and react-test-renderer's concurrent-mode env check fires. Tests still pass correctly.
const originalError = console.error.bind(console);
console.error = (...args: Parameters<typeof console.error>) => {
  const msg = typeof args[0] === 'string' ? args[0] : '';
  if (
    msg.includes('not configured to support act') ||
    msg.includes('inside a test was not wrapped in act')
  ) {
    return;
  }
  originalError(...args);
};

jest.mock('../src/core/reference/reference.service', () => ({
  referenceService: {
    getReference: jest.fn(() => Promise.resolve(jest.requireActual('./fixtures/reference').REFERENCE)),
  },
}));

// Native Google sign-in module: unavailable under Jest.
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(() => Promise.resolve(true)),
    hasPreviousSignIn: jest.fn(() => false),
    signIn: jest.fn(() => Promise.resolve({ type: 'cancelled', data: null })),
    signOut: jest.fn(() => Promise.resolve(null)),
  },
  isCancelledResponse: (response: { type: string }) => response.type === 'cancelled',
  isErrorWithCode: (error: unknown) =>
    error instanceof Error && typeof (error as Error & { code?: unknown }).code === 'string',
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    IN_PROGRESS: 'IN_PROGRESS',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
    SIGN_IN_REQUIRED: 'SIGN_IN_REQUIRED',
  },
}));

jest.mock('expo-linking', () => ({
  createURL: (path: string) => `studafly://${path.replace(/^\//, '')}`,
  openURL: jest.fn(),
}));

jest.mock('expo-device', () => ({ __esModule: true, isDevice: true }));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'ExponentPushToken[test-device]' })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  useLastNotificationResponse: jest.fn(() => null),
}));

// Documents: native file, camera, scanner and PDF modules (unavailable under Jest).
jest.mock('expo-file-system', () => {
  // In-memory file system shared by File and Directory.
  const files = new Map<string, Uint8Array>();
  const join = (parts: (string | { uri: string })[]) =>
    parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class MockFile {
    static files = files;
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split('/').pop() ?? '';
    }
    get exists() {
      return files.has(this.uri);
    }
    get size() {
      return files.get(this.uri)?.length || 1024;
    }
    create() {
      files.set(this.uri, new Uint8Array());
    }
    write(content: Uint8Array | string) {
      files.set(this.uri, new Uint8Array(typeof content === 'string' ? jest.requireActual('buffer').Buffer.from(content) : content));
    }
    bytes() {
      return Promise.resolve(files.get(this.uri) ?? new Uint8Array());
    }
    delete() {
      files.delete(this.uri);
    }
  }
  class MockDirectory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return [...files.keys()].some((k) => k.startsWith(`${this.uri}/`));
    }
    create() {}
    delete() {
      [...files.keys()].filter((k) => k.startsWith(`${this.uri}/`)).forEach((k) => files.delete(k));
    }
    list() {
      return [...files.keys()]
        .filter((k) => k.startsWith(`${this.uri}/`) && !k.slice(this.uri.length + 1).includes('/'))
        .map((k) => new MockFile(k));
    }
  }
  return {
    File: MockFile,
    Directory: MockDirectory,
    Paths: {
      cache: new MockDirectory('file:///cache'),
      document: new MockDirectory('file:///document'),
      availableDiskSpace: 10 * 1024 * 1024 * 1024,
    },
  };
});

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  requestMediaLibraryPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  launchCameraAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: 'compatible' },
  MediaTypeOptions: { Images: 'Images' },
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
}));

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: {
    manipulate: jest.fn((uri: string) => ({
      renderAsync: () =>
        Promise.resolve({ saveAsync: () => Promise.resolve({ uri: `${uri}.converted.jpg`, width: 1, height: 1 }) }),
    })),
  },
}));

jest.mock('react-native-document-scanner-plugin', () => ({
  __esModule: true,
  default: { scanDocument: jest.fn(() => Promise.resolve({ status: 'cancel' })) },
  ResponseType: { Base64: 'base64', ImageFilePath: 'imageFilePath' },
  ScanDocumentResponseStatus: { Success: 'success', Cancel: 'cancel' },
}));

jest.mock('react-native-pdf', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: View };
});

// Offline copies: the real AES-256-GCM, from Node.
jest.mock('react-native-quick-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    __esModule: true,
    default: { Buffer: jest.requireActual('buffer').Buffer },
    createCipheriv: nodeCrypto.createCipheriv,
    createDecipheriv: nodeCrypto.createDecipheriv,
    createHash: nodeCrypto.createHash,
    randomBytes: nodeCrypto.randomBytes,
  };
});

// Keychain: in memory, sync and async API.
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    __items: items,
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    getItem: jest.fn((key: string) => items.get(key) ?? null),
    setItem: jest.fn((key: string, value: string) => void items.set(key, value)),
    getItemAsync: jest.fn((key: string) => Promise.resolve(items.get(key) ?? null)),
    setItemAsync: jest.fn((key: string, value: string) => Promise.resolve(void items.set(key, value))),
    deleteItemAsync: jest.fn((key: string) => Promise.resolve(void items.delete(key))),
  };
});

// No biometry nor code by default: the documents lock stays out of the way.
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  getEnrolledLevelAsync: jest.fn(() => Promise.resolve(0)),
  supportedAuthenticationTypesAsync: jest.fn(() => Promise.resolve([])),
  authenticateAsync: jest.fn(() => Promise.resolve({ success: true })),
}));

jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// MMKV is a Nitro module (native only): one in-memory store per instance id.
jest.mock('react-native-mmkv', () => {
  const instances = new Map<string, Map<string, unknown>>();
  return {
    __instances: instances,
    createMMKV: jest.fn((config?: { id?: string }) => {
      const id = config?.id ?? 'mmkv.default';
      if (!instances.has(id)) instances.set(id, new Map());
      const values = instances.get(id)!;
      return {
        getString: (key: string) => values.get(key) as string | undefined,
        getBoolean: (key: string) => values.get(key) as boolean | undefined,
        set: (key: string, value: unknown) => void values.set(key, value),
        remove: (key: string) => values.delete(key),
        clearAll: () => values.clear(),
      };
    }),
  };
});
