import apiClient from '@/core/api/client';
import { ENDPOINTS } from '@/core/api/endpoints';
import { ApiResponse } from '@/core/api/types/api.types';
import type { DeparturePlan } from '../types/jourj.types';

export const jourjService = {
  async getDeparturePlan(mobilityId: string): Promise<DeparturePlan> {
    const { data } = await apiClient.get<ApiResponse<DeparturePlan>>(ENDPOINTS.MOBILITY_DEPARTURE_PLAN(mobilityId));
    return data.data;
  },

  async setStepChecked(mobilityId: string, stepId: string, checked: boolean): Promise<void> {
    const url = ENDPOINTS.MOBILITY_DEPARTURE_STEP_CHECK(mobilityId, stepId);
    if (checked) await apiClient.put(url);
    else await apiClient.delete(url);
  },
};
