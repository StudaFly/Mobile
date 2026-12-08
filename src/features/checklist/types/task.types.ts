import type { DocumentCategory } from '@/features/documents';

export type TaskCategory = 'admin' | 'finance' | 'housing' | 'health' | 'practical';
export type TaskPriority = 1 | 2 | 3;
export type TaskSource = 'template' | 'ai' | 'custom';
export interface TaskLink {
  label: string;
  url: string;
}

export interface Task {
  id: string;
  mobilityId: string;
  title: string;
  description?: string;
  category: TaskCategory;
  deadline?: string | null;
  daysUntilDeadline?: number | null;
  isCompleted: boolean;
  priority: TaskPriority;
  source?: TaskSource | null;
  links?: TaskLink[];
  /** Set on a "scan your …" task: adding a document of this category completes it. */
  documentCategory?: DocumentCategory | null;
}
