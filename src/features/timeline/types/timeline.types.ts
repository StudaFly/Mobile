import type { TaskCategory, TaskSource } from '@/features/checklist';

export type TimelineFilter = TaskCategory | 'all';

export interface TimelineTask {
  id: string;
  mobilityId: string;
  title: string;
  description?: string;
  category: TaskCategory;
  deadline?: string | null;
  daysUntilDeadline?: number | null;
  isCompleted: boolean;
  priority: 1 | 2 | 3;
  source?: TaskSource | null;
}

export interface TimelineGroup {
  monthKey: string;
  monthLabel: string;
  tasks: TimelineTask[];
}
