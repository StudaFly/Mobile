import apiClient from '@/core/api/client';
import { ENDPOINTS } from '@/core/api/endpoints';
import { ApiResponse } from '@/core/api/types/api.types';
import type { DailyTip } from '../types/dailyTip.types';

export const dailyTipService = {
  async getDailyTip(mobilityId: string): Promise<DailyTip> {
    const { data } = await apiClient.get<ApiResponse<DailyTip>>(ENDPOINTS.MOBILITY_DAILY_TIP(mobilityId));
    return data.data;
  },
};
