import { z } from 'zod';
import { TaskConstraints } from './task-constraints';
import { TaskStatus } from './task-status';

export const CreateTaskSchema = z.strictObject({
  title: z.string().trim().min(1).max(TaskConstraints.TITLE_MAX_LENGTH),

  description: z
    .string()
    .max(TaskConstraints.DESCRIPTION_MAX_LENGTH)
    .optional(),

  status: z.enum(TaskStatus).optional(),
});

export type CreateTaskRequest = z.infer<typeof CreateTaskSchema>;
