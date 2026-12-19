import { z } from 'zod';

export const ValidationErrorSchema = z.object({
  statusCode: z.literal(400),
  error: z.literal('Bad Request'),
  message: z.literal('Validation failed'),
  errors: z.array(
    z.object({
      field: z.string().nullable(),
      message: z.string(),
    }),
  ),
});

export type ValidationError = z.infer<typeof ValidationErrorSchema>;
