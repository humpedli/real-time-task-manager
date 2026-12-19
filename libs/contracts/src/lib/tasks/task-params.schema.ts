import { z } from 'zod';

export const TaskParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, {
      error: 'Task ID must be a positive integer.',
    })
    .transform(Number)
    .pipe(
      z.int().positive().max(2147483647, {
        error: 'Task ID exceeds the maximum allowed value.',
      }),
    ),
});

export type TaskParams = z.infer<typeof TaskParamsSchema>;
