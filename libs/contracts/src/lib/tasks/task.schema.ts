import { z } from 'zod';
import { TaskConstraints } from './task-constraints';
import { TaskStatus } from './task-status';
import { PositiveIntSchema } from './positive-int.schema';

export const TaskSchema = z.object({
  id: PositiveIntSchema,
  title: z.string().min(1).max(TaskConstraints.TITLE_MAX_LENGTH),
  description: z.string().max(TaskConstraints.DESCRIPTION_MAX_LENGTH),
  status: z.enum(TaskStatus),
  version: PositiveIntSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Task = Readonly<z.infer<typeof TaskSchema>>;
