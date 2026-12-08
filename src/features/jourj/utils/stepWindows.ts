import type { DeparturePlanStep } from '../types/jourj.types';

export type StepWindow = 'today' | 'tomorrow' | 'later';

export const STEP_WINDOWS: readonly StepWindow[] = ['today', 'tomorrow', 'later'];

export const STEP_WINDOW_LABELS: Record<StepWindow, string> = {
  today: "Aujourd'hui",
  tomorrow: 'Demain',
  later: 'Dans 48 h et plus',
};

const DAY_MS = 86_400_000;

export const PREVIEW_UNTIL_DAYS = 7;
const WEEKDAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// The departure date has no time zone: dueAt and departureAt are wall-clock times of the plan, sent as UTC.
function wallClock(now: Date): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds());
}

function daysFromNow(moment: string, now: Date): number {
  return Math.floor(Date.parse(moment) / DAY_MS) - Math.floor(wallClock(now) / DAY_MS);
}

export function daysUntilDeparture(departureAt: string, now: Date): number {
  return daysFromNow(departureAt, now);
}

export function hasDeparted(departureAt: string, now: Date): boolean {
  return Date.parse(departureAt) <= wallClock(now);
}

export function stepWindow(dueAt: string, now: Date): StepWindow {
  const days = daysFromNow(dueAt, now);
  if (days <= 0) return 'today';
  return days === 1 ? 'tomorrow' : 'later';
}

export function isPastStep(dueAt: string, now: Date): boolean {
  return Date.parse(dueAt) < wallClock(now);
}

export function groupSteps(steps: DeparturePlanStep[], now: Date) {
  return STEP_WINDOWS.map((window) => ({
    window,
    steps: steps.filter((step) => stepWindow(step.dueAt, now) === window),
  })).filter((group) => group.steps.length > 0);
}

export function formatStepTime(dueAt: string): string {
  const date = new Date(dueAt);
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} · ${hours}h${minutes}`;
}
