import apiClient from '@/core/api/client';
import { ENDPOINTS } from '@/core/api/endpoints';
import { ApiResponse } from '@/core/api/types/api.types';
import type { AuthUser, ContentLocale } from '../types/auth.types';

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  enableNotifications?: boolean;
  avatarEmoji?: string;
  institution?: string;
  profilePictureUri?: string;
  locale?: ContentLocale;
}

export const userService = {
  async getMe(): Promise<AuthUser> {
    const { data } = await apiClient.get<ApiResponse<AuthUser>>(ENDPOINTS.USERS_ME);
    return data.data;
  },

  async patchMe(payload: UpdateProfilePayload): Promise<AuthUser> {
    const { data } = await apiClient.patch<ApiResponse<AuthUser>>(ENDPOINTS.USERS_ME, payload);
    return data.data;
  },

  async deleteMe(): Promise<void> {
    await apiClient.delete(ENDPOINTS.USERS_ME);
  },
};
