import apiClient from '@/core/api/client';
import { ENDPOINTS } from '@/core/api/endpoints';
import { ApiResponse } from '@/core/api/types/api.types';
import type { DestinationTips } from '../types/guide.types';

export const tipsService = {
  async getTips(destinationId: string): Promise<DestinationTips> {
    const { data } = await apiClient.get<ApiResponse<DestinationTips>>(ENDPOINTS.DESTINATION_TIPS(destinationId));
    return data.data;
  },
};
