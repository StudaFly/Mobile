import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn() }),
}));

jest.mock('../../../src/core/api/client', () => ({
  __esModule: true,
  default: { post: jest.fn(), get: jest.fn() },
}));

import { TaskCard } from '../../../src/features/checklist/components/TaskCard';
import type { Task } from '../../../src/features/checklist/types/task.types';

const LINKS = [
  { label: "Études à l'étranger : ta prise en charge santé (ameli)", url: 'https://www.ameli.fr/etudes' },
  { label: "CLEISS : sécurité sociale et séjours à l'étranger", url: 'https://www.cleiss.fr/' },
];

const task = (fields: Partial<Task> = {}): Task => ({
  id: 't1',
  mobilityId: 'm1',
  title: 'Demander la carte européenne',
  category: 'health',
  isCompleted: false,
  priority: 2,
  source: 'ai',
  ...fields,
});

function renderCard(value: Task) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TaskCard task={value} onComplete={jest.fn()} onDelete={jest.fn()} />
    </QueryClientProvider>,
  );
}

describe('TaskCard official sources', () => {
  it('lists the sources once the task is opened and opens them in the browser', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const card = renderCard(task({ description: 'Commande-la sur ton compte.', links: LINKS }));

    expect(card.queryByText('Sources officielles')).toBeNull();
    fireEvent.press(card.getByText('Demander la carte européenne'));

    expect(card.getByText('Commande-la sur ton compte.')).toBeTruthy();
    expect(card.getByRole('header', { name: 'Sources officielles' })).toBeTruthy();
    const links = card.getAllByRole('link');
    expect(links.map((link) => link.props.accessibilityLabel)).toEqual([
      "Études à l'étranger : ta prise en charge santé (ameli), ouvre le navigateur",
      "CLEISS : sécurité sociale et séjours à l'étranger, ouvre le navigateur",
    ]);

    fireEvent.press(links[1]);
    expect(openURL).toHaveBeenCalledWith('https://www.cleiss.fr/');
    openURL.mockRestore();
  });

  it('opens a task that only has sources', () => {
    const card = renderCard(task({ links: LINKS }));

    fireEvent.press(card.getByText('Demander la carte européenne'));

    expect(card.getAllByRole('link')).toHaveLength(2);
  });

  it('shows no source block without links', () => {
    const card = renderCard(task({ source: 'template', description: 'Une description.', links: [] }));

    fireEvent.press(card.getByText('Demander la carte européenne'));

    expect(card.getByText('Une description.')).toBeTruthy();
    expect(card.queryByText('Sources officielles')).toBeNull();
  });
});
