import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksModule } from './tasks/tasks.module';
import { getDatabaseConfig, getDatabaseEnv } from '../database/database.config';
import { HealthController } from './health/health.controller';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const env = getDatabaseEnv(config);
        return {
          ...getDatabaseConfig(env),
          autoLoadEntities: true,
          migrationsRun: env.RUN_MIGRATIONS === 'true',
        };
      },
    }),
    TasksModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
