import type { Task, TaskStatus } from '@task-manager/contracts';

export function filterTasks<T extends Task>(
  tasks: readonly T[],
  search: string,
  status: TaskStatus | null,
): readonly T[] {
  const query = search.trim().toLowerCase();
  if (!query && !status) return tasks;

  return tasks.filter((task) => {
    if (status && task.status !== status) return false;

    return (
      !query ||
      task.title.toLowerCase().includes(query) ||
      task.description.toLowerCase().includes(query) ||
      `t-${task.id}`.includes(query)
    );
  });
}
