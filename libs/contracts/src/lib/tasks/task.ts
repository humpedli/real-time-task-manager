import type { TaskStatus } from './task-status';

export interface Task {
  readonly id: number;
  readonly title: string;
  readonly description: string;
  readonly status: TaskStatus;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
