import type { Task } from '../types/task.types';

export function canUpgradeToAi(tasks: Task[]): boolean {
  return (
    tasks.some((task) => task.source === 'template' && !task.isCompleted) &&
    !tasks.some((task) => task.source === 'ai')
  );
}
