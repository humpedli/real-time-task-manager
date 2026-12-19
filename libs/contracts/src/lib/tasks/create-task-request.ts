import type { TaskStatus } from './task-status';

export interface CreateTaskRequest {
  title: string;
  description?: string;
  status?: TaskStatus;
}
