import { z } from 'zod';
import { type Task } from './task.schema';
import { PositiveIntSchema } from './positive-int.schema';

export const TaskEvent = {
  CREATED: 'task.created',
  UPDATED: 'task.updated',
  DELETED: 'task.deleted',
} as const;

export const TaskDeletedSchema = z.object({
  id: PositiveIntSchema,
});

export type TaskDeleted = z.infer<typeof TaskDeletedSchema>;

export interface ServerToClientEvents {
  [TaskEvent.CREATED]: (task: Task) => void;
  [TaskEvent.UPDATED]: (task: Task) => void;
  [TaskEvent.DELETED]: (data: TaskDeleted) => void;
}
