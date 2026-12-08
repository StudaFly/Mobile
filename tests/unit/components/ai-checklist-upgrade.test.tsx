import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('../../../src/features/checklist/services/checklist.service', () => ({
  checklistService: { upgradeToAi: jest.fn() },
}));

import { checklistService } from '../../../src/features/checklist/services/checklist.service';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';
import type { Task, TaskSource } from '../../../src/features/checklist/types/task.types';
import { AiChecklistUpgradeButton } from '../../../src/features/checklist/components/AiChecklistUpgradeButton';
import { canUpgradeToAi } from '../../../src/features/checklist/utils/aiUpgrade';

const TITLE = 'Passer à la checklist IA';

const task = (id: string, source: TaskSource | null, isCompleted = false): Task => ({
  id,
  mobilityId: 'm1',
  title: `Task ${id}`,
  category: 'admin',
  isCompleted,
  priority: 2,
  source,
});

const TASKS = [task('1', 'template'), task('2', 'template', true), task('3', 'custom')];

function setPremium(active: boolean) {
  useAuthStore.getState().setUser(
    { id: 'u1', premium: { active, source: active ? 'purchase' : null, until: null } } as AuthUser,
    'token',
  );
}

function renderButton(tasks: Task[] = TASKS) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AiChecklistUpgradeButton mobilityId="m1" tasks={tasks} />
    </QueryClientProvider>,
  );
}

const pressReplace = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((button) => button.text === 'Remplacer')?.onPress?.();
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  setPremium(true);
});

describe('canUpgradeToAi', () => {
  it('needs an open template task and no AI task', () => {
    expect(canUpgradeToAi(TASKS)).toBe(true);
    expect(canUpgradeToAi([task('1', 'template', true), task('2', null)])).toBe(false);
    expect(canUpgradeToAi([task('1', 'template'), task('2', 'ai')])).toBe(false);
  });
});

describe('AiChecklistUpgradeButton', () => {
  it('is hidden without Premium', () => {
    setPremium(false);
    expect(renderButton().queryByLabelText(TITLE)).toBeNull();
  });

  it('is hidden once the checklist comes from the AI', () => {
    expect(renderButton([task('1', 'ai')]).queryByLabelText(TITLE)).toBeNull();
  });

  it('asks before replacing the tasks', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    fireEvent.press(renderButton().getByLabelText(TITLE));

    expect(alert.mock.calls[0][1]).toContain('Tes tâches cochées et tes tâches perso sont conservées.');
    expect(checklistService.upgradeToAi).not.toHaveBeenCalled();
  });

  it('replaces the tasks after confirmation', async () => {
    (checklistService.upgradeToAi as jest.Mock).mockResolvedValue({ status: 'upgraded', removed: 1, added: 20 });
    const alert = pressReplace();
    fireEvent.press(renderButton().getByLabelText(TITLE));

    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith(TITLE, 'Checklist IA en place : 20 tâches adaptées à ta destination.'),
    );
    expect(checklistService.upgradeToAi).toHaveBeenCalledWith('m1');
  });

  it('explains when the AI checklist is not ready', async () => {
    (checklistService.upgradeToAi as jest.Mock).mockResolvedValue({ status: 'unavailable', removed: 0, added: 0 });
    const alert = pressReplace();
    fireEvent.press(renderButton().getByLabelText(TITLE));

    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith(
        TITLE,
        "La checklist IA n'est pas encore prête pour ta destination. Réessaie plus tard.",
      ),
    );
  });

  it('shows the API error', async () => {
    (checklistService.upgradeToAi as jest.Mock).mockRejectedValue('offline');
    const alert = pressReplace();
    fireEvent.press(renderButton().getByLabelText(TITLE));

    await waitFor(() => expect(alert).toHaveBeenLastCalledWith(TITLE, 'Impossible de passer à la checklist IA.'));
  });
});
