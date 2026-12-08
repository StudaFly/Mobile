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
jest.mock('../../../src/features/jourj/services/jourj.service', () => ({
  jourjService: { getDeparturePlan: jest.fn() },
}));

import { mobilityService } from '../../../src/features/mobility/services/mobility.service';
import { jourjService } from '../../../src/features/jourj/services/jourj.service';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';
import { JOURJ_QUERY_KEY, useJourJ } from '../../../src/features/jourj/hooks/useJourJ';

function setPremium(active: boolean) {
  useAuthStore.getState().setUser(
    { id: 'u1', premium: { active, source: active ? 'organization' : null, until: null } } as AuthUser,
    'token',
  );
}

const wrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  setPremium(true);
  useMobilityStore.getState().reset();
  (mobilityService.getById as jest.Mock).mockResolvedValue({ id: 'm1', destinationId: 'd1' });
  (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue({
    locale: 'fr',
    source: 'template',
    departureDate: '2027-03-10',
    steps: [],
  });
});

describe('useJourJ', () => {
  it('exports a constant query key', () => {
    expect(JOURJ_QUERY_KEY).toBe('departure-plan');
  });

  it('waits for an active mobility', () => {
    const { result } = renderHook(() => useJourJ(), { wrapper: wrapper() });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.mobility).toBeUndefined();
    expect(jourjService.getDeparturePlan).not.toHaveBeenCalled();
  });

  it('loads the plan of the active mobility', async () => {
    useMobilityStore.getState().setActiveMobilityId('m1');
    const { result } = renderHook(() => useJourJ(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data?.source).toBe('template'));
    expect(jourjService.getDeparturePlan).toHaveBeenCalledWith('m1');
    expect(result.current.mobility?.id).toBe('m1');
    expect(result.current.premium).toBe(true);
  });

  it('never asks for the plan without Premium', async () => {
    setPremium(false);
    useMobilityStore.getState().setActiveMobilityId('m1');
    const { result } = renderHook(() => useJourJ(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.mobility?.id).toBe('m1'));
    expect(result.current.premium).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(jourjService.getDeparturePlan).not.toHaveBeenCalled();
  });
});
