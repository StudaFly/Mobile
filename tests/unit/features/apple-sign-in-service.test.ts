const mockApple = {
  isAvailableAsync: jest.fn(),
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
};
jest.mock('expo-apple-authentication', () => mockApple);

const mockCrypto = {
  getRandomBytes: jest.fn((count: number) => new Uint8Array(count).fill(171)),
  digestStringAsync: jest.fn(async (algorithm: string, data: string) => `${algorithm}(${data})`),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
};
jest.mock('expo-crypto', () => mockCrypto);

import { Platform } from 'react-native';
import { env } from '@/core/config/env';
import {
  appleSignInService,
  isAppleSignInCancelled,
} from '../../../src/features/auth/services/appleSignIn.service';

const RAW_NONCE = 'ab'.repeat(32);

const credential = (overrides: Record<string, unknown> = {}) => ({
  user: 'apple-user',
  identityToken: 'apple-id-token',
  authorizationCode: 'apple-code',
  fullName: { givenName: 'Lucas', familyName: 'Martin' },
  email: 'lucas@icloud.com',
  ...overrides,
});

describe('appleSignInService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApple.isAvailableAsync.mockResolvedValue(true);
    mockApple.signInAsync.mockResolvedValue(credential());
  });

  it('asks for name and email with a hashed nonce, and returns the raw one', async () => {
    const result = await appleSignInService.getCredential();

    expect(mockApple.signInAsync).toHaveBeenCalledWith({
      requestedScopes: [0, 1],
      nonce: `SHA-256(${RAW_NONCE})`,
    });
    expect(result).toEqual({
      idToken: 'apple-id-token',
      authorizationCode: 'apple-code',
      nonce: RAW_NONCE,
      firstName: 'Lucas',
      lastName: 'Martin',
    });
  });

  it('omits the name Apple only shares on the first authorization', async () => {
    mockApple.signInAsync.mockResolvedValue(credential({ fullName: { givenName: null, familyName: null } }));

    const result = await appleSignInService.getCredential();

    expect(result.firstName).toBeUndefined();
    expect(result.lastName).toBeUndefined();
  });

  it('reports a closed sheet as a cancellation', async () => {
    mockApple.signInAsync.mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));

    const error = await appleSignInService.getCredential().catch((err: unknown) => err);

    expect(isAppleSignInCancelled(error)).toBe(true);
  });

  it('fails with a readable message when no identity token comes back', async () => {
    mockApple.signInAsync.mockResolvedValue(credential({ identityToken: null }));

    await expect(appleSignInService.getCredential()).rejects.toThrow('La connexion Apple a échoué');
  });

  it('turns unknown errors into a readable message', async () => {
    mockApple.signInAsync.mockRejectedValue(Object.assign(new Error('boom'), { code: 'ERR_REQUEST_FAILED' }));

    const error = await appleSignInService.getCredential().catch((err: unknown) => err);

    expect(isAppleSignInCancelled(error)).toBe(false);
    expect((error as Error).message).toBe('La connexion Apple a échoué. Réessaie.');
  });

  it('explains when the device cannot use Sign in with Apple', async () => {
    mockApple.isAvailableAsync.mockResolvedValue(false);

    await expect(appleSignInService.getCredential()).rejects.toThrow("n'est pas");
    expect(mockApple.signInAsync).not.toHaveBeenCalled();
  });

  it('is only offered on iOS', () => {
    const original = Platform.OS;
    try {
      Platform.OS = 'ios';
      expect(appleSignInService.isSupported()).toBe(true);
      Platform.OS = 'android';
      expect(appleSignInService.isSupported()).toBe(false);
    } finally {
      Platform.OS = original;
    }
  });

  it('is not offered in a build signed with a free Apple account', () => {
    const original = Platform.OS;
    try {
      Platform.OS = 'ios';
      env.IOS_FREE_SIGNING = true;
      expect(appleSignInService.isSupported()).toBe(false);
    } finally {
      env.IOS_FREE_SIGNING = false;
      Platform.OS = original;
    }
  });
});
