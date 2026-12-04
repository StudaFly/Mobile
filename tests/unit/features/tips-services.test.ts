jest.mock('../../../src/core/api/client', () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

import apiClient from '../../../src/core/api/client';
import { ENDPOINTS } from '../../../src/core/api/endpoints';
import { tipsService } from '../../../src/features/guide/services/tips.service';
import { dailyTipService } from '../../../src/features/dashboard/services/dailyTip.service';

const mockGet = apiClient.get as jest.Mock;

describe('tips services', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads the tips of a destination without a locale parameter', async () => {
    const tips = { locale: 'fr', saving: ['Cuisine maison'], cultural: [] };
    mockGet.mockResolvedValue({ data: { data: tips, message: 'OK' } });

    await expect(tipsService.getTips('d1')).resolves.toEqual(tips);
    expect(mockGet).toHaveBeenCalledWith(ENDPOINTS.DESTINATION_TIPS('d1'));
  });

  it('loads the daily tip of a mobility', async () => {
    mockGet.mockResolvedValue({ data: { data: { locale: 'fr', tip: null }, message: 'OK' } });

    await expect(dailyTipService.getDailyTip('m1')).resolves.toEqual({ locale: 'fr', tip: null });
    expect(mockGet).toHaveBeenCalledWith(ENDPOINTS.MOBILITY_DAILY_TIP('m1'));
  });
});
