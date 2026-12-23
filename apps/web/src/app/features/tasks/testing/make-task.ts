import { type Task, TaskStatus } from '@task-manager/contracts';

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 106,
    title: 'Review shelf labels',
    description: 'Check shelf labels for accuracy.',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
    ...overrides,
  };
}
