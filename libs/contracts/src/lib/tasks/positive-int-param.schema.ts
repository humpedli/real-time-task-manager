import { z } from 'zod';

export const PositiveIntParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/, {
    error: 'Value must be a positive integer.',
  })
  .transform(Number)
  .pipe(
    z.int().positive().max(2147483647, {
      error: 'Value exceeds the maximum allowed value.',
    }),
  );
