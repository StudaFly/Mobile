import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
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
import { persistentStorage } from '../../../src/core/storage/persistentStorage';
import { JOURJ_QUERY_KEY, useJourJ } from '../../../src/features/jourj/hooks/useJourJ';
import { checkedStepsStorageKey, useCheckedSteps } from '../../../src/features/jourj/hooks/useCheckedSteps';

const wrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  persistentStorage.clearAll();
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
  });
});

describe('useCheckedSteps', () => {
  it('stores the ticked steps per mobility', () => {
    const { result } = renderHook(() => useCheckedSteps('m1'));

    act(() => result.current.toggle('a'));
    act(() => result.current.toggle('b'));
    act(() => result.current.toggle('a'));

    expect([...result.current.checked]).toEqual(['b']);
    expect(persistentStorage.getString(checkedStepsStorageKey('m1'))).toBe('["b"]');
    expect(checkedStepsStorageKey('m1')).toBe('studafly.jourj.m1');
  });

  it('reads the stored ticks and ignores unreadable data', () => {
    persistentStorage.setString(checkedStepsStorageKey('m1'), '["a", 3]');
    persistentStorage.setString(checkedStepsStorageKey('m2'), '{oops');

    expect([...renderHook(() => useCheckedSteps('m1')).result.current.checked]).toEqual(['a']);
    expect(renderHook(() => useCheckedSteps('m2')).result.current.checked.size).toBe(0);
  });

  it('keeps the ticks in memory when the storage fails', () => {
    const setString = jest.spyOn(persistentStorage, 'setString').mockImplementation(() => {
      throw new Error('storage');
    });
    const { result } = renderHook(() => useCheckedSteps('m1'));

    act(() => result.current.toggle('a'));

    expect(setString).toHaveBeenCalled();
    expect(result.current.checked.has('a')).toBe(true);
    setString.mockRestore();
  });

  it('does nothing without a mobility and follows a mobility change', () => {
    persistentStorage.setString(checkedStepsStorageKey('m2'), '["z"]');
    const { result, rerender } = renderHook(({ id }: { id: string | undefined }) => useCheckedSteps(id), {
      initialProps: { id: undefined as string | undefined },
    });

    act(() => result.current.toggle('a'));
    expect(result.current.checked.size).toBe(0);

    rerender({ id: 'm2' });
    expect([...result.current.checked]).toEqual(['z']);
  });
});
