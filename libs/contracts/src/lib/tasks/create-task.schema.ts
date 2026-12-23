import { z } from 'zod';
import { TaskConstraints } from './task-constraints';
import { TaskStatus } from './task-status';

function excludesNul(value: string) {
  return !value.includes('\0');
}

export const CreateTaskSchema = z.strictObject({
  title: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? 'Title is required.'
          : 'Title must be a string.',
    })
    .trim()
    .min(1, { error: 'Title is required.' })
    .refine(excludesNul, 'Null characters are not allowed.')
    .max(TaskConstraints.TITLE_MAX_LENGTH, {
      error: `Title cannot exceed ${TaskConstraints.TITLE_MAX_LENGTH} characters.`,
    }),

  description: z
    .string({ error: 'Description must be a string.' })
    .refine(excludesNul, 'Null characters are not allowed.')
    .max(TaskConstraints.DESCRIPTION_MAX_LENGTH, {
      error: `Description cannot exceed ${TaskConstraints.DESCRIPTION_MAX_LENGTH} characters.`,
    })
    .optional(),

  status: z
    .enum(TaskStatus, {
      error: 'Please select a valid status.',
    })
    .optional(),
});

export type CreateTaskRequest = z.infer<typeof CreateTaskSchema>;
