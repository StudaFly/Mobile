import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import { AxiosError, AxiosHeaders } from 'axios';

jest.mock('../../../src/navigation/stacks/AuthStack', () => ({
  AuthStack: () => {
    const { Text: T } = jest.requireActual('react-native');
    return <T>auth stack</T>;
  },
}));
jest.mock('../../../src/navigation/stacks/B2CStack', () => ({
  B2CStack: () => {
    const { Text: T } = jest.requireActual('react-native');
    return <T>student space</T>;
  },
}));
jest.mock('../../../src/navigation/stacks/B2BStack', () => ({ B2BStack: () => null }));
jest.mock('../../../src/features/organization', () => ({
  InvitationScreen: () => null,
  useInvitationStore: (selector: (s: { pendingToken: null }) => unknown) => selector({ pendingToken: null }),
}));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  createNavigationContainerRef: () => ({ isReady: () => false, navigate: jest.fn() }),
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Screen: ({ component: Component }: { component: React.ComponentType }) => <Component />,
  }),
}));
jest.mock('../../../src/core/storage/secureStorage', () => ({
  secureStorage: { getToken: jest.fn(() => Promise.resolve('token')), clearTokens: jest.fn(() => Promise.resolve()) },
}));
jest.mock('../../../src/features/auth/services/user.service', () => ({ userService: { getMe: jest.fn() } }));
jest.mock('../../../src/features/mobility/services/mobility.service', () => ({ mobilityService: { getAll: jest.fn() } }));

import { userService } from '../../../src/features/auth/services/user.service';
import { mobilityService } from '../../../src/features/mobility/services/mobility.service';
import { saveSessionSnapshot } from '../../../src/features/auth/offlineSession';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { secureCache } from '../../../src/core/storage/secureCache';
import { RootNavigator } from '../../../src/navigation/RootNavigator';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';

const user = { id: 'u1', name: 'Lucas', accountType: 'student', role: 'student' } as AuthUser;

beforeEach(() => {
  secureCache.clearAll();
  useAuthStore.getState().clearAuth();
  useMobilityStore.getState().reset();
});

describe('starting without network', () => {
  it('opens the student space with the last known profile', async () => {
    saveSessionSnapshot(user, 'mob-1');
    (userService.getMe as jest.Mock).mockRejectedValue(new AxiosError('Network Error'));
    (mobilityService.getAll as jest.Mock).mockRejectedValue(new AxiosError('Network Error'));

    render(<RootNavigator />);

    expect(await screen.findByText('student space')).toBeTruthy();
    expect(useAuthStore.getState().user?.name).toBe('Lucas');
    expect(useMobilityStore.getState().activeMobilityId).toBe('mob-1');
  });

  it('asks to log in without a saved profile', async () => {
    (userService.getMe as jest.Mock).mockRejectedValue(new AxiosError('Network Error'));
    render(<RootNavigator />);
    expect(await screen.findByText('auth stack')).toBeTruthy();
  });

  it('never restores a session the server refused', async () => {
    saveSessionSnapshot(user, 'mob-1');
    (userService.getMe as jest.Mock).mockRejectedValue(
      new AxiosError('x', 'ERR', undefined, undefined, {
        status: 401,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      }),
    );

    render(<RootNavigator />);

    expect(await screen.findByText('auth stack')).toBeTruthy();
    await waitFor(() => expect(secureCache.getJSON('session_snapshot')).toBeNull());
  });
});
