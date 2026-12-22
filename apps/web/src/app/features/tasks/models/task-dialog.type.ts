import type { Task } from '@task-manager/contracts';

export type TaskDialog =
  | { type: 'create' }
  | { type: 'edit'; task: Task }
  | { type: 'delete'; task: Task };
