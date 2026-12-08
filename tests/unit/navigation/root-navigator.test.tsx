import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

jest.mock('../../../src/features/auth', () => ({
  useAuthStore: jest.fn(),
  userService: { getMe: jest.fn(() => Promise.resolve({ id: 'u1' })) },
  clearLocalSession: jest.fn(),
  loadSessionSnapshot: jest.fn(() => null),
  saveSessionSnapshot: jest.fn(),
  WebOnlyScreen: () => {
    const { Text: T } = jest.requireActual('react-native');
    return <T>web only</T>;
  },
}));

jest.mock('../../../src/features/organization', () => ({
  InvitationScreen: () => null,
  useInvitationStore: (selector: (s: { pendingToken: null }) => unknown) => selector({ pendingToken: null }),
}));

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

jest.mock('../../../src/navigation/stacks/B2BStack', () => ({
  B2BStack: () => {
    const { Text: T } = jest.requireActual('react-native');
    return <T>school staff space</T>;
  },
}));

jest.mock('../../../src/features/mobility', () => ({
  mobilityService: { getAll: jest.fn(() => Promise.resolve([])) },
  useMobilityStore: jest.requireActual('../../../src/features/mobility/store/mobility.store').useMobilityStore,
}));

jest.mock('../../../src/core/storage/secureStorage', () => ({
  secureStorage: { getToken: jest.fn(() => Promise.resolve(null)) },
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

import { clearLocalSession, useAuthStore, userService } from '../../../src/features/auth';
import { mobilityService, useMobilityStore } from '../../../src/features/mobility';
import { RootNavigator } from '../../../src/navigation/RootNavigator';

const mockUseAuthStore = useAuthStore as unknown as jest.Mock;
const mockGetAll = mobilityService.getAll as jest.Mock;
const activeMobilityId = () => useMobilityStore.getState().activeMobilityId;

const mockSetUser = jest.fn();
const as = (isAuthenticated: boolean, accountType: string | null) => {
  const state = { isAuthenticated, accountType, user: { id: 'u1' }, token: 'token', setUser: mockSetUser };
  mockUseAuthStore.mockReturnValue(state);
  (useAuthStore as unknown as { getState: () => typeof state }).getState = () => state;
};

function captureAppState() {
  const handlers: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    handlers.push(handler as (state: AppStateStatus) => void);
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  return (state: AppStateStatus) => handlers.forEach((handler) => handler(state));
}

beforeEach(() => {
  useMobilityStore.getState().reset();
});

describe('RootNavigator — account type branches', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    [false, null, 'auth stack'],
    [true, 'student', 'student space'],
    [true, 'org_staff', 'school staff space'],
    [true, 'platform_admin', 'web only'],
  ])('authenticated=%s accountType=%s → %s', async (isAuthenticated, accountType, expected) => {
    as(isAuthenticated, accountType);

    render(<RootNavigator />);

    await waitFor(() => expect(screen.getByText(expected)).toBeTruthy());
  });

  it('never shows the staff space to a student', async () => {
    as(true, 'student');

    render(<RootNavigator />);

    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(screen.queryByText('school staff space')).toBeNull();
  });
});

describe('RootNavigator — existing mobility after sign-in', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('selects the most recent mobility before showing the student space', async () => {
    let resolve: (value: { id: string }[]) => void = () => undefined;
    mockGetAll.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    as(true, 'student');

    render(<RootNavigator />);

    await waitFor(() => expect(mockGetAll).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('student space')).toBeNull();

    resolve([{ id: 'm-recent' }, { id: 'm-old' }]);

    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(activeMobilityId()).toBe('m-recent');
  });

  it('opens the student space without a mobility when there is none', async () => {
    as(true, 'student');

    render(<RootNavigator />);

    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(activeMobilityId()).toBeNull();
  });

  it('still opens the student space when the mobility list is unreachable', async () => {
    mockGetAll.mockRejectedValueOnce(new Error('Network Error'));
    as(true, 'student');

    render(<RootNavigator />);

    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(clearLocalSession).not.toHaveBeenCalled();
  });

  it('ends the session when the mobility list is refused', async () => {
    mockGetAll.mockRejectedValueOnce({ isAxiosError: true, response: { status: 401 } });
    as(true, 'student');

    render(<RootNavigator />);

    await waitFor(() => expect(clearLocalSession).toHaveBeenCalledTimes(1));
  });

  it.each(['org_staff', 'platform_admin'])('does not load mobilities for %s', async (accountType) => {
    as(true, accountType);

    render(<RootNavigator />);

    await waitFor(() => expect(screen.queryByText('student space')).toBeNull());
    expect(mockGetAll).not.toHaveBeenCalled();
  });
});

describe('RootNavigator — mobility kept in sync', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('loads the mobility again after signing out and back in with the same account', async () => {
    mockGetAll.mockResolvedValue([{ id: 'm1' }]);
    as(true, 'student');
    const view = render(<RootNavigator />);
    await waitFor(() => expect(activeMobilityId()).toBe('m1'));

    act(() => useMobilityStore.getState().reset());
    as(false, null);
    view.rerender(<RootNavigator />);
    await waitFor(() => expect(screen.getByText('auth stack')).toBeTruthy());

    as(true, 'student');
    view.rerender(<RootNavigator />);

    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(mockGetAll).toHaveBeenCalledTimes(2);
    expect(activeMobilityId()).toBe('m1');
  });

  it('picks up a mobility created on the web when the app comes back to the foreground', async () => {
    const onChange = captureAppState();
    mockGetAll.mockResolvedValueOnce([]);
    as(true, 'student');
    render(<RootNavigator />);
    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(activeMobilityId()).toBeNull();

    mockGetAll.mockResolvedValueOnce([{ id: 'm-web' }]);
    act(() => onChange('active'));

    await waitFor(() => expect(activeMobilityId()).toBe('m-web'));
  });

  it('keeps the selected mobility when it still exists', async () => {
    useMobilityStore.getState().setActiveMobilityId('m-old');
    mockGetAll.mockResolvedValueOnce([{ id: 'm-recent' }, { id: 'm-old' }]);
    as(true, 'student');

    render(<RootNavigator />);

    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());
    expect(activeMobilityId()).toBe('m-old');
  });
});

describe('RootNavigator — profile kept in sync', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('reloads the profile changed on another device when the app comes back', async () => {
    const onChange = captureAppState();
    const me = { id: 'u1', name: 'Lucas Bernard', locale: 'en-GB' };
    (userService.getMe as jest.Mock).mockResolvedValue(me);
    as(true, 'student');
    render(<RootNavigator />);
    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());

    act(() => onChange('active'));

    await waitFor(() => expect(mockSetUser).toHaveBeenCalledWith(me, 'token'));
  });

  it('keeps the current profile when the reload fails', async () => {
    const onChange = captureAppState();
    (userService.getMe as jest.Mock).mockRejectedValue(new Error('offline'));
    as(true, 'student');
    render(<RootNavigator />);
    await waitFor(() => expect(screen.getByText('student space')).toBeTruthy());

    act(() => onChange('active'));

    await waitFor(() => expect(userService.getMe).toHaveBeenCalledTimes(1));
    expect(mockSetUser).not.toHaveBeenCalled();
    expect(clearLocalSession).not.toHaveBeenCalled();
  });

  it('does not ask for the profile when logged out', () => {
    const onChange = captureAppState();
    as(false, null);
    render(<RootNavigator />);

    act(() => onChange('active'));

    expect(userService.getMe).not.toHaveBeenCalled();
  });
});
