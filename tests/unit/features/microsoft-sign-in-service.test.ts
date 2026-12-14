const mockPromptAsync = jest.fn();
const mockAuthRequestConfigs: Record<string, unknown>[] = [];

class MockAuthRequest {
  codeVerifier = 'pkce-verifier';
  constructor(config: Record<string, unknown>) {
    mockAuthRequestConfigs.push(config);
  }
  promptAsync(...args: unknown[]) {
    return mockPromptAsync(...args);
  }
}

const mockAuthSession = {
  AuthRequest: MockAuthRequest,
  Prompt: { SelectAccount: 'select_account' },
  makeRedirectUri: jest.fn(() => 'studafly://auth'),
  exchangeCodeAsync: jest.fn(),
};
jest.mock('expo-auth-session', () => mockAuthSession);

const mockWebBrowser = { maybeCompleteAuthSession: jest.fn() };
jest.mock('expo-web-browser', () => mockWebBrowser);

const mockCrypto = { randomUUID: jest.fn(() => 'request-nonce') };
jest.mock('expo-crypto', () => mockCrypto);

const mockEnv = { MICROSOFT_CLIENT_ID: 'entra-client-id', MICROSOFT_TENANT_ID: 'common' };
jest.mock('../../../src/core/config/env', () => ({ env: mockEnv }));

type ServiceModule = typeof import('../../../src/features/auth/services/microsoftSignIn.service');

// The service loads its modules once: reload it for each test.
function loadService(): ServiceModule {
  let mod: ServiceModule | undefined;
  jest.isolateModules(() => {
    mod = jest.requireActual<ServiceModule>('../../../src/features/auth/services/microsoftSignIn.service');
  });
  return mod!;
}

/** Unsigned JWT: the service only reads the nonce, the backend verifies the signature. */
function idToken(claims: Record<string, unknown>): string {
  const encode = (value: object) =>
    globalThis.btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256', kid: 'k1' })}.${encode(claims)}.signature`;
}

const VALID_ID_TOKEN = idToken({ nonce: 'request-nonce', oid: 'oid-1', tid: 'tid-1' });
const success = { type: 'success', params: { code: 'auth-code', state: 'state' }, errorCode: null };

describe('microsoftSignInService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthRequestConfigs.length = 0;
    mockEnv.MICROSOFT_CLIENT_ID = 'entra-client-id';
    mockEnv.MICROSOFT_TENANT_ID = 'common';
    mockPromptAsync.mockResolvedValue(success);
    mockAuthSession.exchangeCodeAsync.mockResolvedValue({ idToken: VALID_ID_TOKEN });
  });

  it('runs Authorization Code + PKCE in the browser and returns the ID token', async () => {
    const { microsoftSignInService } = loadService();

    await expect(microsoftSignInService.getIdToken()).resolves.toBe(VALID_ID_TOKEN);

    expect(mockAuthSession.makeRedirectUri).toHaveBeenCalledWith({ scheme: 'studafly', path: 'auth' });
    expect(mockAuthRequestConfigs).toEqual([
      {
        clientId: 'entra-client-id',
        scopes: ['openid', 'profile', 'email'],
        redirectUri: 'studafly://auth',
        usePKCE: true,
        prompt: 'select_account',
        extraParams: { nonce: 'request-nonce' },
      },
    ]);
    const endpoints = {
      authorizationEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    };
    expect(mockPromptAsync).toHaveBeenCalledWith(endpoints);
    // Public client: the code is redeemed with the PKCE verifier, no secret.
    expect(mockAuthSession.exchangeCodeAsync).toHaveBeenCalledWith(
      {
        clientId: 'entra-client-id',
        code: 'auth-code',
        redirectUri: 'studafly://auth',
        scopes: ['openid', 'profile', 'email'],
        extraParams: { code_verifier: 'pkce-verifier' },
      },
      endpoints,
    );
  });

  it('uses the configured tenant', async () => {
    mockEnv.MICROSOFT_TENANT_ID = 'studafly.onmicrosoft.com';
    const { microsoftSignInService } = loadService();

    await microsoftSignInService.getIdToken();

    expect(mockPromptAsync).toHaveBeenCalledWith({
      authorizationEndpoint: 'https://login.microsoftonline.com/studafly.onmicrosoft.com/oauth2/v2.0/authorize',
      tokenEndpoint: 'https://login.microsoftonline.com/studafly.onmicrosoft.com/oauth2/v2.0/token',
    });
  });

  it('completes a pending web auth session when it is loaded', () => {
    loadService();

    expect(mockWebBrowser.maybeCompleteAuthSession).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['cancel', { type: 'cancel' }],
    ['dismiss', { type: 'dismiss' }],
    ['access_denied', { type: 'error', params: {}, errorCode: null, error: { code: 'access_denied' } }],
  ])('reports %s as a cancellation', async (_, result) => {
    mockPromptAsync.mockResolvedValue(result);
    const { microsoftSignInService, isMicrosoftSignInCancelled } = loadService();

    const error = await microsoftSignInService.getIdToken().catch((err: unknown) => err);

    expect(isMicrosoftSignInCancelled(error)).toBe(true);
    expect(mockAuthSession.exchangeCodeAsync).not.toHaveBeenCalled();
  });

  it('explains that a sign-in is already in progress', async () => {
    mockPromptAsync.mockResolvedValue({ type: 'locked' });
    const { microsoftSignInService, isMicrosoftSignInCancelled } = loadService();

    const error = await microsoftSignInService.getIdToken().catch((err: unknown) => err);

    expect(isMicrosoftSignInCancelled(error)).toBe(false);
    expect((error as Error).message).toContain('déjà en cours');
  });

  it('fails fast when Microsoft sign-in is not configured', async () => {
    mockEnv.MICROSOFT_CLIENT_ID = '';
    const { microsoftSignInService, isMicrosoftSignInCancelled } = loadService();

    const error = await microsoftSignInService.getIdToken().catch((err: unknown) => err);

    expect(isMicrosoftSignInCancelled(error)).toBe(false);
    expect((error as Error).message).toContain("n'est pas configurée");
    expect(mockPromptAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['an authorization error', () => mockPromptAsync.mockResolvedValue({ type: 'error', params: {}, errorCode: null, error: { code: 'invalid_request' } })],
    ['a success without code', () => mockPromptAsync.mockResolvedValue({ type: 'success', params: {}, errorCode: null })],
    ['a failed token exchange', () => mockAuthSession.exchangeCodeAsync.mockRejectedValue(new Error('invalid_grant'))],
    ['a missing ID token', () => mockAuthSession.exchangeCodeAsync.mockResolvedValue({ accessToken: 'at' })],
    ['an ID token issued for another request', () => mockAuthSession.exchangeCodeAsync.mockResolvedValue({ idToken: idToken({ nonce: 'other' }) })],
    ['an ID token without nonce', () => mockAuthSession.exchangeCodeAsync.mockResolvedValue({ idToken: idToken({ oid: 'oid-1' }) })],
    ['a malformed ID token', () => mockAuthSession.exchangeCodeAsync.mockResolvedValue({ idToken: 'not-a-jwt' })],
  ])('fails with a readable error on %s', async (_, arrange) => {
    arrange();
    const { microsoftSignInService, isMicrosoftSignInCancelled } = loadService();

    const error = await microsoftSignInService.getIdToken().catch((err: unknown) => err);

    expect(isMicrosoftSignInCancelled(error)).toBe(false);
    expect((error as Error).message).toBe('La connexion Microsoft a échoué. Réessaie.');
  });

  it('does not crash when the native modules are missing and explains how to fix it', async () => {
    jest.doMock('expo-web-browser', () => {
      throw new Error("Cannot find native module 'ExpoWebBrowser'");
    });
    // The modules are required lazily (outside isolateModules): drop the cached mocks first.
    jest.resetModules();
    try {
      const { microsoftSignInService, isMicrosoftSignInCancelled } = loadService();

      const error = await microsoftSignInService.getIdToken().catch((err: unknown) => err);

      expect(isMicrosoftSignInCancelled(error)).toBe(false);
      expect((error as Error).message).toContain('npx expo run:');
      expect(mockPromptAsync).not.toHaveBeenCalled();
    } finally {
      jest.doMock('expo-web-browser', () => mockWebBrowser);
    }
  });
});
