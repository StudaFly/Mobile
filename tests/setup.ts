// Global test setup
import { notifyManager } from '@tanstack/react-query';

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
  class MockFile {
    static written = new Map<string, Uint8Array>();
    uri: string;
    size = 1024;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return MockFile.written.has(this.uri);
    }
    create() {
      MockFile.written.set(this.uri, new Uint8Array());
    }
    write(content: Uint8Array) {
      MockFile.written.set(this.uri, content);
    }
    delete() {
      MockFile.written.delete(this.uri);
    }
  }
  return { File: MockFile, Paths: { cache: { uri: 'file:///cache' }, document: { uri: 'file:///document' } } };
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
