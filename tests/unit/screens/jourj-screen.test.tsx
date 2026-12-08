import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));
jest.mock('../../../src/features/mobility/services/mobility.service', () => ({
  mobilityService: { getById: jest.fn(), getDestination: jest.fn() },
}));
jest.mock('../../../src/features/jourj/services/jourj.service', () => ({
  jourjService: { getDeparturePlan: jest.fn(), setStepChecked: jest.fn() },
}));

import { mobilityService } from '../../../src/features/mobility/services/mobility.service';
import { jourjService } from '../../../src/features/jourj/services/jourj.service';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { JourJScreen } from '../../../src/features/jourj/screens/JourJScreen';
import { AI_CONTENT_NOTICE } from '../../../src/features/guide/components/AiContentNotice';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';
import type { DeparturePlanStep } from '../../../src/features/jourj/types/jourj.types';

const NOW = new Date(2027, 2, 8, 15, 0);
const DEPARTURE_AT = '2027-03-10T12:00:00Z';

const step = (id: string, title: string, hours: number, dueAt: string): DeparturePlanStep => ({
  id,
  title,
  description: `${title} : détails`,
  category: 'admin',
  hoursBeforeDeparture: hours,
  dueAt,
  checked: false,
});

const STEPS = [
  step('0-aa', 'Rassemble tes documents', 48, '2027-03-08T12:00:00Z'),
  step('1-bb', 'Vérifie ta carte bancaire', 40, '2027-03-08T20:00:00Z'),
  step('2-cc', 'Termine tes bagages', 24, '2027-03-09T12:00:00Z'),
  step('3-dd', 'Rejoins ton logement', 0, DEPARTURE_AT),
];

const plan = (source: 'ai' | 'template', ticked: string[] = []) => ({
  locale: 'fr',
  source,
  departureDate: '2027-03-10',
  departureAt: DEPARTURE_AT,
  steps: STEPS.map((s) => ({ ...s, checked: ticked.includes(s.id) })),
});

const BAGS = 'Termine tes bagages, mar. 9 mars · 12h00';

function setPremium(active: boolean) {
  useAuthStore.getState().setUser(
    { id: 'u1', premium: { active, source: active ? 'organization' : null, until: null } } as AuthUser,
    'token',
  );
}

function renderScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <JourJScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'hrtime',
      'performance',
    ],
  });
  setPremium(true);
  useMobilityStore.getState().reset();
  useMobilityStore.getState().setActiveMobilityId('m1');
  (mobilityService.getById as jest.Mock).mockResolvedValue({ id: 'm1', destinationId: 'd1' });
  (mobilityService.getDestination as jest.Mock).mockResolvedValue({ id: 'd1', city: 'Lisbonne', country: 'Portugal' });
  (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template'));
  (jourjService.setStepChecked as jest.Mock).mockResolvedValue(undefined);
});

afterEach(() => jest.useRealTimers());

describe('JourJScreen', () => {
  it('groups the steps by window', async () => {
    const screen = renderScreen();

    await screen.findByText("Aujourd'hui");
    expect(screen.getByText('Demain')).toBeTruthy();
    expect(screen.getByText('Dans 48 h et plus')).toBeTruthy();
    expect(screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel)).toEqual([
      'Rassemble tes documents, lun. 8 mars · 12h00, échéance passée',
      'Vérifie ta carte bancaire, lun. 8 mars · 20h00',
      'Termine tes bagages, mar. 9 mars · 12h00',
      'Rejoins ton logement, mer. 10 mars · 12h00',
    ]);
    expect(screen.queryByRole('summary')).toBeNull();
    expect(await screen.findByRole('header', { name: 'Lisbonne' })).toBeTruthy();
    expect(screen.queryByText('Bientôt disponible 🚧')).toBeNull();
  });

  it('saves a tick on the server and counts it at once', async () => {
    const screen = renderScreen();
    const box = await screen.findByLabelText(BAGS);
    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template', ['2-cc']));

    fireEvent.press(box);

    expect(await screen.findByText('1 sur 4 étapes faites')).toBeTruthy();
    expect(screen.getByLabelText(BAGS).props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 25 });
    expect(jourjService.setStepChecked).toHaveBeenCalledWith('m1', '2-cc', true);
  });

  it('shows the steps ticked on another device', async () => {
    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template', ['2-cc']));
    const screen = renderScreen();

    expect((await screen.findByLabelText(BAGS)).props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByText('1 sur 4 étapes faites')).toBeTruthy();
  });

  it('unticks a step on the server', async () => {
    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template', ['2-cc']));
    const screen = renderScreen();
    const box = await screen.findByLabelText(BAGS);
    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template'));

    fireEvent.press(box);

    expect(await screen.findByText('0 sur 4 étapes faites')).toBeTruthy();
    expect(jourjService.setStepChecked).toHaveBeenCalledWith('m1', '2-cc', false);
  });

  it('rolls a tick back when the server refuses it', async () => {
    (jourjService.setStepChecked as jest.Mock).mockRejectedValue(new Error('offline'));
    const screen = renderScreen();

    fireEvent.press(await screen.findByLabelText(BAGS));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('offline')).toBeTruthy();
    expect(screen.getByLabelText(BAGS).props.accessibilityState).toEqual({ checked: false });
    expect(screen.getByText('0 sur 4 étapes faites')).toBeTruthy();
  });

  it('picks up the ticks of another device when the app comes back', async () => {
    const screen = renderScreen();
    await screen.findByText('0 sur 4 étapes faites');
    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template', ['0-aa']));

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(await screen.findByText('1 sur 4 étapes faites')).toBeTruthy();
    focusManager.setFocused(undefined);
  });

  it('presents the plan as a preview more than 7 days before departure', async () => {
    jest.setSystemTime(new Date(2027, 1, 1, 8, 0));
    const screen = renderScreen();

    expect(await screen.findByText('Ton plan Jour J, à suivre dans les 2 derniers jours')).toBeTruthy();
    expect(screen.getByRole('summary')).toBeTruthy();
    expect(screen.getByText('Départ dans 37 jours : tu peux déjà le parcourir.')).toBeTruthy();
    expect(screen.getByText('Dans 48 h et plus')).toBeTruthy();
    expect(screen.queryByText('Échéance passée')).toBeNull();
  });

  it('shows no banner from 7 days before departure', async () => {
    jest.setSystemTime(new Date(2027, 2, 3, 8, 0));
    const screen = renderScreen();

    await screen.findByText('0 sur 4 étapes faites');
    expect(screen.queryByRole('summary')).toBeNull();
  });

  it('no longer flags overdue steps once departed', async () => {
    jest.setSystemTime(new Date(2027, 2, 11, 10, 0));
    const screen = renderScreen();

    await screen.findByText('0 sur 4 étapes faites');
    expect(screen.queryByText('Échéance passée')).toBeNull();
  });

  it('presents the Premium mode to a free account without any step', async () => {
    setPremium(false);
    const screen = renderScreen();

    expect(await screen.findByRole('header', { name: 'Le Mode Jour J fait partie de Premium' })).toBeTruthy();
    expect(
      screen.getByText('Un plan heure par heure pour tes 48 dernières heures avant le départ, adapté à ta destination.'),
    ).toBeTruthy();
    expect(screen.getByText('Disponible avec Premium')).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(jourjService.getDeparturePlan).not.toHaveBeenCalled();
  });

  it('shows the AI notice only for an AI plan', async () => {
    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('ai'));
    const ai = renderScreen();
    expect(await ai.findByLabelText(AI_CONTENT_NOTICE)).toBeTruthy();
    ai.unmount();

    (jourjService.getDeparturePlan as jest.Mock).mockResolvedValue(plan('template'));
    const generic = renderScreen();
    await generic.findByText('0 sur 4 étapes faites');
    expect(generic.queryByLabelText(AI_CONTENT_NOTICE)).toBeNull();
  });

  it('invites to create a mobility when there is none', async () => {
    useMobilityStore.getState().reset();
    const screen = renderScreen();

    expect(screen.getByText('Aucune mobilité configurée')).toBeTruthy();
    fireEvent.press(screen.getByText('Créer ma mobilité'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateMobility');
    expect(jourjService.getDeparturePlan).not.toHaveBeenCalled();
  });

  it('shows the API error and retries', async () => {
    (jourjService.getDeparturePlan as jest.Mock).mockRejectedValue(
      new AxiosError('boom', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status: 500,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { error: { code: 'INTERNAL_ERROR', message: 'Erreur serveur' } },
      }),
    );
    const screen = renderScreen();

    expect(await screen.findByText('Erreur serveur')).toBeTruthy();
    fireEvent.press(screen.getByText('Réessayer'));
    await waitFor(() => expect(jourjService.getDeparturePlan).toHaveBeenCalledTimes(2));
  });

  it('goes back', async () => {
    const screen = renderScreen();
    await screen.findByText("Aujourd'hui");

    fireEvent.press(screen.getByLabelText('Retour'));
    expect(mockNavigation.goBack).toHaveBeenCalled();
  });
});
