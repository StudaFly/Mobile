import React from 'react';
import { fireEvent, render as baseRender } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DepartureStep } from '../../../src/features/jourj/components/DepartureStep';
import type { DeparturePlanStep } from '../../../src/features/jourj/types/jourj.types';

const STEP: DeparturePlanStep = {
  id: '2-cc',
  title: 'Termine tes bagages',
  description: 'Pèse ta valise avant de partir.',
  category: 'practical',
  hoursBeforeDeparture: 24,
  dueAt: '2027-03-09T00:00:00Z',
  checked: false,
};

const render = (ui: React.ReactElement) =>
  baseRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe('DepartureStep', () => {
  it('is an accessible checkbox that toggles the step', () => {
    const onToggle = jest.fn();
    const { getByRole, getByText } = render(
      <DepartureStep step={STEP} checked={false} isPast={false} onToggle={onToggle} />,
    );

    const checkbox = getByRole('checkbox');
    expect(checkbox.props.accessibilityState).toEqual({ checked: false });
    expect(checkbox.props.accessibilityLabel).toBe('Termine tes bagages, mar. 9 mars · 00h00');
    expect(getByText('Pèse ta valise avant de partir.')).toBeTruthy();

    fireEvent.press(checkbox);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('shows the checked state', () => {
    const { getByRole, queryByText } = render(
      <DepartureStep step={STEP} checked isPast onToggle={jest.fn()} />,
    );

    expect(getByRole('checkbox').props.accessibilityState).toEqual({ checked: true });
    expect(queryByText('Échéance passée')).toBeNull();
  });

  it('flags an overdue step that is not done', () => {
    const { getByRole, getByText } = render(
      <DepartureStep step={STEP} checked={false} isPast onToggle={jest.fn()} />,
    );

    expect(getByText('Échéance passée')).toBeTruthy();
    expect(getByRole('checkbox').props.accessibilityLabel).toContain('échéance passée');
  });
});
