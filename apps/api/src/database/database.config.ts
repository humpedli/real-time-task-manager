import type { ConfigService } from '@nestjs/config';
import type { DataSourceOptions } from 'typeorm';
import { z } from 'zod';
import { migrations } from './migrations';

const DatabaseEnvSchema = z.object({
  POSTGRES_HOST: z.string().min(1),
  POSTGRES_PORT: z.coerce.number().int().min(1).max(65535),
  POSTGRES_USER: z.string().min(1),
  POSTGRES_PASSWORD: z.string().min(1),
  POSTGRES_DB: z.string().min(1),
  RUN_MIGRATIONS: z.enum(['true', 'false']).default('false'),
});

export function getDatabaseEnv(config: ConfigService) {
  const result = DatabaseEnvSchema.safeParse(
    Object.fromEntries(
      Object.keys(DatabaseEnvSchema.shape).map((key) => [key, config.get(key)]),
    ),
  );

  if (!result.success) {
    throw new Error(
      `Invalid database environment:\n${z.prettifyError(result.error)}`,
    );
  }

  return result.data;
}

export function getDatabaseConfig(
  env: z.infer<typeof DatabaseEnvSchema>,
): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.POSTGRES_HOST,
    port: env.POSTGRES_PORT,
    username: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    database: env.POSTGRES_DB,
    synchronize: false,
    migrations,
  };
}
