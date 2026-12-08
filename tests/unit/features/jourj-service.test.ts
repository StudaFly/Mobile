jest.mock('../../../src/core/api/client', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

import apiClient from '../../../src/core/api/client';
import { ENDPOINTS } from '../../../src/core/api/endpoints';
import { jourjService } from '../../../src/features/jourj/services/jourj.service';
import {
  daysUntilDeparture,
  formatStepTime,
  hasDeparted,
  groupSteps,
  isPastStep,
  stepWindow,
} from '../../../src/features/jourj/utils/stepWindows';
import type { DeparturePlanStep } from '../../../src/features/jourj/types/jourj.types';

const mockGet = apiClient.get as jest.Mock;
const mockPut = apiClient.put as jest.Mock;
const mockDelete = apiClient.delete as jest.Mock;
const NOW = new Date(2027, 2, 8, 9, 0);

const step = (id: string, dueAt: string): DeparturePlanStep => ({
  id,
  title: `Step ${id}`,
  description: 'Description',
  category: 'practical',
  hoursBeforeDeparture: 0,
  dueAt,
  checked: false,
});

describe('jourjService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads the departure plan of a mobility without a locale parameter', async () => {
    const plan = { locale: 'fr', source: 'template', departureDate: '2027-03-10', steps: [] };
    mockGet.mockResolvedValue({ data: { data: plan, message: 'OK' } });

    await expect(jourjService.getDeparturePlan('m1')).resolves.toEqual(plan);
    expect(mockGet).toHaveBeenCalledWith(ENDPOINTS.MOBILITY_DEPARTURE_PLAN('m1'));
    expect(ENDPOINTS.MOBILITY_DEPARTURE_PLAN('m1')).toBe('/mobilities/m1/departure-plan');
  });

  it('ticks a step with PUT and unticks it with DELETE', async () => {
    mockPut.mockResolvedValue({ status: 204 });
    mockDelete.mockResolvedValue({ status: 204 });

    await jourjService.setStepChecked('m1', '2-cc', true);
    await jourjService.setStepChecked('m1', '2-cc', false);

    expect(mockPut).toHaveBeenCalledWith('/mobilities/m1/departure-plan/checks/2-cc');
    expect(mockDelete).toHaveBeenCalledWith('/mobilities/m1/departure-plan/checks/2-cc');
  });
});

describe('step windows', () => {
  it('groups by day relative to now, overdue steps staying in today', () => {
    expect(stepWindow('2027-03-01T10:00:00Z', NOW)).toBe('today');
    expect(stepWindow('2027-03-08T23:59:00Z', NOW)).toBe('today');
    expect(stepWindow('2027-03-09T00:00:00Z', NOW)).toBe('tomorrow');
    expect(stepWindow('2027-03-10T00:00:00Z', NOW)).toBe('later');
  });

  it('reads dueAt as the wall-clock time of the plan', () => {
    expect(isPastStep('2027-03-08T08:59:00Z', NOW)).toBe(true);
    expect(isPastStep('2027-03-08T09:01:00Z', NOW)).toBe(false);
  });

  it('counts the days left and detects the departure', () => {
    expect(daysUntilDeparture('2027-03-10T12:00:00Z', NOW)).toBe(2);
    expect(daysUntilDeparture('2027-03-10T12:00:00Z', new Date(2027, 1, 1, 8, 0))).toBe(37);
    expect(hasDeparted('2027-03-10T12:00:00Z', new Date(2027, 2, 10, 11, 59))).toBe(false);
    expect(hasDeparted('2027-03-10T12:00:00Z', new Date(2027, 2, 10, 12, 0))).toBe(true);
  });

  it('keeps the chronological order and drops empty windows', () => {
    const steps = [step('a', '2027-03-08T00:00:00Z'), step('b', '2027-03-12T00:00:00Z')];

    expect(groupSteps(steps, NOW).map((group) => [group.window, group.steps.map((s) => s.id)])).toEqual([
      ['today', ['a']],
      ['later', ['b']],
    ]);
  });

  it('formats the time in French', () => {
    expect(formatStepTime('2027-03-09T21:00:00Z')).toBe('mar. 9 mars · 21h00');
    expect(formatStepTime('2027-08-01T00:00:00Z')).toBe('dim. 1 août · 00h00');
  });
});
