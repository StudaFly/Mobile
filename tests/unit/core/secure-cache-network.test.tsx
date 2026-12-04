import { act, renderHook } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { secureCache } from '../../../src/core/storage/secureCache';
import { STORAGE_KEYS } from '../../../src/core/storage/storage.keys';
import { __network, isOnline, startNetworkMonitoring, useIsOnline } from '../../../src/core/network/network';
import { isNetworkError } from '../../../src/core/api/errors';
import { AxiosError, AxiosHeaders } from 'axios';

describe('secureCache', () => {
  beforeEach(() => secureCache.clearAll());

  it('stores JSON under a key kept in the keychain (this device only)', () => {
    secureCache.setJSON('profile', { name: 'Lucas' });

    expect(secureCache.getJSON('profile')).toEqual({ name: 'Lucas' });
    const [key, value, options] = (SecureStore.setItem as jest.Mock).mock.calls.at(-1)!;
    expect(key).toBe(STORAGE_KEYS.SECURE_CACHE_KEY);
    expect(value).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(options).toEqual({ keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  });

  it('returns null for a missing or unreadable value', () => {
    expect(secureCache.getJSON('nothing')).toBeNull();
    secureCache.setJSON('x', 1);
    secureCache.delete('x');
    expect(secureCache.getJSON('x')).toBeNull();
  });

  it('forgets everything and its key', () => {
    secureCache.setJSON('profile', { name: 'Lucas' });
    secureCache.clearAll();

    expect(secureCache.getJSON('profile')).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(STORAGE_KEYS.SECURE_CACHE_KEY, expect.anything());
  });
});

describe('network', () => {
  afterEach(() => act(() => __network.setOnline(true)));

  it('counts only a known absence of network as offline', () => {
    expect(__network.isOnlineState({ isConnected: true, isInternetReachable: null })).toBe(true);
    expect(__network.isOnlineState({ isConnected: false, isInternetReachable: null })).toBe(false);
    expect(__network.isOnlineState({ isConnected: true, isInternetReachable: false })).toBe(false);
  });

  it('tells the components and React Query', () => {
    startNetworkMonitoring();
    startNetworkMonitoring(); // idempotent
    expect(NetInfo.addEventListener).toHaveBeenCalledTimes(1);
    const listener = (NetInfo.addEventListener as jest.Mock).mock.calls[0][0];
    const { result } = renderHook(() => useIsOnline());

    act(() => listener({ isConnected: false, isInternetReachable: false }));
    expect(result.current).toBe(false);
    expect(isOnline()).toBe(false);
    expect(onlineManager.isOnline()).toBe(false);

    act(() => listener({ isConnected: true, isInternetReachable: true }));
    expect(result.current).toBe(true);
    expect(onlineManager.isOnline()).toBe(true);
  });

  it('recognises a request without answer', () => {
    expect(isNetworkError(new AxiosError('Network Error'))).toBe(true);
    const http = new AxiosError('x', 'ERR', undefined, undefined, {
      status: 500,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {},
    });
    expect(isNetworkError(http)).toBe(false);
    expect(isNetworkError(new Error('x'))).toBe(false);
  });
});
