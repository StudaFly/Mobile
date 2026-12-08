import { useSyncExternalStore } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

let online = true;
const listeners = new Set<() => void>();

/** Unknown reachability (null) counts as online: only a known absence of network is offline. */
function isOnlineState(state: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

function setOnline(value: boolean): void {
  if (value === online) return;
  online = value;
  listeners.forEach((listener) => listener());
}

let started = false;

/** Feeds the network state to React Query (queries pause offline instead of failing) and to
 * useIsOnline. Called once at startup. */
export function startNetworkMonitoring(): void {
  if (started) return;
  started = true;
  onlineManager.setEventListener((setQueryOnline) =>
    NetInfo.addEventListener((state) => {
      const value = isOnlineState(state);
      setOnline(value);
      setQueryOnline(value);
    }),
  );
}

export function isOnline(): boolean {
  return online;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}

/** Tests only. */
export const __network = { setOnline, isOnlineState };
