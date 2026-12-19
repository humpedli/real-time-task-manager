import { z } from 'zod';
import { PositiveIntParamSchema } from './positive-int-param.schema';

export const DeleteTaskQuerySchema = z.strictObject({
  version: PositiveIntParamSchema,
});

export type DeleteTaskQuery = z.infer<typeof DeleteTaskQuerySchema>;
