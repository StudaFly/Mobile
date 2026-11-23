jest.mock('../../../src/core/api/client', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

import apiClient from '../../../src/core/api/client';
import { authService } from '../../../src/features/auth/services/auth.service';
import { ENDPOINTS } from '../../../src/core/api/endpoints';

const mockPost = apiClient.post as jest.Mock;

const mockAuthResponse = {
  user: { id: '1', email: 'test@test.com', name: 'Test', role: 'student', isPremium: false, createdAt: '2024' },
  accessToken: 'access123',
  refreshToken: 'refresh123',
};

describe('authService', () => {
  beforeAll(() => {
    (globalThis as Record<string, unknown>).__DEV__ = false;
  });

  afterAll(() => {
    (globalThis as Record<string, unknown>).__DEV__ = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('calls POST to AUTH_LOGIN endpoint with payload', async () => {
      mockPost.mockResolvedValue({ data: { data: mockAuthResponse } });
      const payload = { email: 'test@test.com', password: 'password123' };

      const result = await authService.login(payload);

      expect(mockPost).toHaveBeenCalledWith(ENDPOINTS.AUTH_LOGIN, payload);
      expect(result).toEqual(mockAuthResponse);
    });

    it('returns user and tokens from response', async () => {
      mockPost.mockResolvedValue({ data: { data: mockAuthResponse } });
      const result = await authService.login({ email: 'a@b.com', password: 'pw' });

      expect(result.accessToken).toBe('access123');
      expect(result.user.email).toBe('test@test.com');
    });
  });

  describe('register', () => {
    it('calls POST to AUTH_REGISTER endpoint with payload', async () => {
      mockPost.mockResolvedValue({ data: { data: mockAuthResponse } });
      const payload = { email: 'new@test.com', password: 'pass', name: 'New User' };

      const result = await authService.register(payload);

      expect(mockPost).toHaveBeenCalledWith(ENDPOINTS.AUTH_REGISTER, payload);
      expect(result).toEqual(mockAuthResponse);
    });
  });

  describe('oauthLogin', () => {
    it('calls POST to Google OAuth endpoint', async () => {
      mockPost.mockResolvedValue({ data: { data: mockAuthResponse } });

      await authService.oauthLogin({ provider: 'google', idToken: 'google-id-token' });

      expect(mockPost).toHaveBeenCalledWith(ENDPOINTS.AUTH_OAUTH_GOOGLE, { idToken: 'google-id-token' });
    });

    it('calls POST to Microsoft OAuth endpoint', async () => {
      mockPost.mockResolvedValue({ data: { data: mockAuthResponse } });

      await authService.oauthLogin({ provider: 'microsoft', idToken: 'ms-id-token' });

      expect(mockPost).toHaveBeenCalledWith(ENDPOINTS.AUTH_OAUTH_MICROSOFT, { idToken: 'ms-id-token' });
    });

    it('sends the whole Apple credential and returns the auth response', async () => {
      mockPost.mockResolvedValue({ data: { data: mockAuthResponse } });
      const credential = {
        idToken: 'apple-id-token',
        authorizationCode: 'apple-code',
        nonce: 'raw-nonce',
        firstName: 'Lucas',
        lastName: 'Martin',
      };

      const result = await authService.oauthLogin({ provider: 'apple', ...credential });

      expect(mockPost).toHaveBeenCalledWith(ENDPOINTS.AUTH_OAUTH_APPLE, credential);
      expect(result.user.email).toBe('test@test.com');
      expect(result.accessToken).toBe('access123');
    });
  });

  describe('logout', () => {
    it('calls POST to AUTH_LOGOUT endpoint', async () => {
      mockPost.mockResolvedValue({});
      await authService.logout();
      expect(mockPost).toHaveBeenCalledWith(ENDPOINTS.AUTH_LOGOUT);
    });
  });
});
