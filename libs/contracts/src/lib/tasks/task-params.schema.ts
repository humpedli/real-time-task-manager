import { z } from 'zod';
import { PositiveIntParamSchema } from './positive-int-param.schema';

export const TaskParamsSchema = z.object({
  id: PositiveIntParamSchema,
});

export type TaskParams = z.infer<typeof TaskParamsSchema>;
