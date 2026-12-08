import type { TaskCategory } from '@/features/checklist/types/task.types';

export type DeparturePlanSource = 'ai' | 'template';

export interface DeparturePlanStep {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  hoursBeforeDeparture: number;
  dueAt: string;
  checked: boolean;
}

export interface DeparturePlan {
  locale: string;
  source: DeparturePlanSource;
  departureDate: string;
  departureAt: string;
  steps: DeparturePlanStep[];
}
