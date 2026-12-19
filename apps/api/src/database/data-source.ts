import 'reflect-metadata';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { getDatabaseConfig } from './database.config';

export default new DataSource({
  ...getDatabaseConfig(new ConfigService()),
  entities: [join(__dirname, '../app/**/*.entity.ts')],
  migrations: [join(__dirname, 'migrations/*{.ts,.js}')],
});
