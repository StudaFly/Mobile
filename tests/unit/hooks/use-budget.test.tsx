import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('../../../src/core/api/client', () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));
jest.mock('../../../src/features/mobility/services/mobility.service', () => ({
  mobilityService: { getById: jest.fn() },
}));

import apiClient from '../../../src/core/api/client';
import { ENDPOINTS } from '../../../src/core/api/endpoints';
import { mobilityService } from '../../../src/features/mobility/services/mobility.service';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { BUDGET_QUERY_KEY, useBudget } from '../../../src/features/budget/hooks/useBudget';
import type { BudgetLifestyle } from '../../../src/features/budget/types/budget.types';

const mockGet = apiClient.get as jest.Mock;

const wrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  useMobilityStore.getState().setActiveMobilityId('m1');
  (mobilityService.getById as jest.Mock).mockResolvedValue({ id: 'm1', destinationId: 'd1' });
  mockGet.mockImplementation((_url, config) =>
    Promise.resolve({ data: { data: { lifestyle: config.params.lifestyle }, message: 'OK' } }),
  );
});

describe('useBudget', () => {
  it('exports a constant query key', () => {
    expect(BUDGET_QUERY_KEY).toBe('budget');
  });

  it('asks the standard budget by default', async () => {
    const { result } = renderHook(() => useBudget(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data?.lifestyle).toBe('standard'));
    expect(mockGet).toHaveBeenCalledWith(ENDPOINTS.DESTINATION_BUDGET('d1'), { params: { lifestyle: 'standard' } });
  });

  it('keeps the previous budget while the next lifestyle loads', async () => {
    const { result, rerender } = renderHook(({ lifestyle }: { lifestyle: BudgetLifestyle }) => useBudget(lifestyle), {
      wrapper: wrapper(),
      initialProps: { lifestyle: 'standard' as BudgetLifestyle },
    });
    await waitFor(() => expect(result.current.data?.lifestyle).toBe('standard'));
    mockGet.mockReturnValue(new Promise(() => {}));

    rerender({ lifestyle: 'economy' });

    await waitFor(() => expect(result.current.isPlaceholderData).toBe(true));
    expect(result.current.data?.lifestyle).toBe('standard');
    expect(mockGet).toHaveBeenLastCalledWith(ENDPOINTS.DESTINATION_BUDGET('d1'), { params: { lifestyle: 'economy' } });
  });
});
