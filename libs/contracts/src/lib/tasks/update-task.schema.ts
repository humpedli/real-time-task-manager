import { z } from 'zod';
import { CreateTaskSchema } from './create-task.schema';
import { PositiveIntSchema } from './positive-int.schema';

export const UpdateTaskSchema = CreateTaskSchema.partial()
  .extend({
    version: PositiveIntSchema,
  })
  .refine(
    ({ title, description, status }) =>
      title !== undefined || description !== undefined || status !== undefined,
    {
      message: 'At least one field must be provided',
    },
  );

export type UpdateTaskRequest = z.infer<typeof UpdateTaskSchema>;
