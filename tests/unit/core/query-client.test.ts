/** React Query treats the app coming back to the foreground as a window focus. */
import { AppState, type AppStateStatus } from 'react-native';
import type { focusManager as FocusManager } from '@tanstack/react-query';

describe('queryClient focus', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('follows the app state', () => {
    let onChange: (state: AppStateStatus) => void = () => undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler as (state: AppStateStatus) => void;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });

    let focusManager = {} as typeof FocusManager;
    jest.isolateModules(() => {
      jest.requireActual('../../../src/core/api/queryClient');
      focusManager = jest.requireActual<{ focusManager: typeof FocusManager }>('@tanstack/react-query').focusManager;
    });

    onChange('background');
    expect(focusManager.isFocused()).toBe(false);
    onChange('active');
    expect(focusManager.isFocused()).toBe(true);
  });
});
