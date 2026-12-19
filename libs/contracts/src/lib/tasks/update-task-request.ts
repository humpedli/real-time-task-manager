import type { CreateTaskRequest } from './create-task-request';

export interface UpdateTaskRequest extends Partial<CreateTaskRequest> {
  version: number;
}
