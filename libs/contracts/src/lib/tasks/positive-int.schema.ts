import { z } from 'zod';

const INT32_MAX = 2_147_483_647;

export const PositiveIntSchema = z.int().positive().max(INT32_MAX, {
  error: 'Value exceeds the maximum allowed value.',
});

export const PositiveIntParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/, {
    error: 'Value must be a positive integer.',
  })
  .transform(Number)
  .pipe(PositiveIntSchema);
