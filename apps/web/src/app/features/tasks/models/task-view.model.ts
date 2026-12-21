import type { Task } from '@task-manager/contracts';

export type TaskViewModel = Task & {
  readonly pending: boolean;
};
