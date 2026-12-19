import { z } from 'zod';
import { TaskSchema } from '../tasks/task.schema';

export const TaskVersionConflictSchema = z.object({
  statusCode: z.literal(409),
  error: z.literal('Conflict'),
  message: z.string(),
  code: z.literal('TASK_VERSION_CONFLICT'),
  currentTask: TaskSchema,
});

export type TaskVersionConflict = z.infer<typeof TaskVersionConflictSchema>;
