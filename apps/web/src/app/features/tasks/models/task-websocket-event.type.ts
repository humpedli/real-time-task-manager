import {
  TaskEvent,
  type Task,
  type TaskDeleted,
} from '@task-manager/contracts';

export type TaskWebsocketEvent =
  | { event: typeof TaskEvent.CREATED; data: Task }
  | { event: typeof TaskEvent.UPDATED; data: Task }
  | { event: typeof TaskEvent.DELETED; data: TaskDeleted };
