import type { ConfigService } from '@nestjs/config';
import type { DataSourceOptions } from 'typeorm';
import { migrations } from './migrations';

export function getDatabaseConfig(config: ConfigService): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.getOrThrow<string>('POSTGRES_HOST'),
    port: Number(config.getOrThrow<string>('POSTGRES_PORT')),
    username: config.getOrThrow<string>('POSTGRES_USER'),
    password: config.getOrThrow<string>('POSTGRES_PASSWORD'),
    database: config.getOrThrow<string>('POSTGRES_DB'),
    synchronize: false,
    migrations,
  };
}
