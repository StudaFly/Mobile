import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('../../../src/features/mobility/services/mobility.service', () => ({
  mobilityService: { getById: jest.fn() },
}));
jest.mock('../../../src/features/guide/services/tips.service', () => ({
  tipsService: { getTips: jest.fn() },
}));
jest.mock('../../../src/features/dashboard/services/dailyTip.service', () => ({
  dailyTipService: { getDailyTip: jest.fn() },
}));

import { mobilityService } from '../../../src/features/mobility/services/mobility.service';
import { tipsService } from '../../../src/features/guide/services/tips.service';
import { dailyTipService } from '../../../src/features/dashboard/services/dailyTip.service';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { TIPS_QUERY_KEY, useDestinationTips } from '../../../src/features/guide/hooks/useDestinationTips';
import { DAILY_TIP_QUERY_KEY, useDailyTip } from '../../../src/features/dashboard/hooks/useDailyTip';

const wrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  useMobilityStore.getState().reset();
  (mobilityService.getById as jest.Mock).mockResolvedValue({ id: 'm1', destinationId: 'd1' });
  (tipsService.getTips as jest.Mock).mockResolvedValue({ locale: 'fr', saving: ['A'], cultural: ['B'] });
  (dailyTipService.getDailyTip as jest.Mock).mockResolvedValue({ locale: 'fr', tip: 'Bois de l’eau' });
});

describe('tips hooks', () => {
  it('export constant query keys', () => {
    expect(TIPS_QUERY_KEY).toBe('tips');
    expect(DAILY_TIP_QUERY_KEY).toBe('daily-tip');
  });

  it('wait for an active mobility', () => {
    renderHook(() => useDestinationTips(), { wrapper: wrapper() });
    renderHook(() => useDailyTip(), { wrapper: wrapper() });

    expect(tipsService.getTips).not.toHaveBeenCalled();
    expect(dailyTipService.getDailyTip).not.toHaveBeenCalled();
  });

  it('load the tips of the active destination', async () => {
    useMobilityStore.getState().setActiveMobilityId('m1');
    const { result } = renderHook(() => useDestinationTips(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data?.cultural).toEqual(['B']));
    expect(tipsService.getTips).toHaveBeenCalledWith('d1');
  });

  it('load the daily tip of the active mobility', async () => {
    useMobilityStore.getState().setActiveMobilityId('m1');
    const { result } = renderHook(() => useDailyTip(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data?.tip).toBe('Bois de l’eau'));
    expect(dailyTipService.getDailyTip).toHaveBeenCalledWith('m1');
  });
});
