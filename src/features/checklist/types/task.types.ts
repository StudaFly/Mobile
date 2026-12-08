import type { DocumentCategory } from '@/features/documents';

export type TaskCategory = 'admin' | 'finance' | 'housing' | 'health' | 'practical';
export type TaskPriority = 1 | 2 | 3;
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
  /** Set on a "scan your …" task: adding a document of this category completes it. */
  documentCategory?: DocumentCategory | null;
}
