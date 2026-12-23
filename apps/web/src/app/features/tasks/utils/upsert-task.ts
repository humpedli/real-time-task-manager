import type { Task } from '@task-manager/contracts';

export function upsertTask(
  tasks: readonly Task[],
  incoming: Task,
): readonly Task[] {
  const existing = tasks.find((task) => task.id === incoming.id);
  if (!existing) return [incoming, ...tasks];
  if (existing.version >= incoming.version) return tasks;

  return tasks.map((task) => (task.id === incoming.id ? incoming : task));
}
