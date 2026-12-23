import type { Task, TaskStatus } from '@task-manager/contracts';

export type TaskStatusChange = {
  task: Task;
  status: TaskStatus;
};
