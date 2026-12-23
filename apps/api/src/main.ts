import { z } from 'zod';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_PREFIX, setupApp } from './app/app.setup';

const PortSchema = z.coerce.number().int().min(1).max(65535).default(3000);

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  // Without a handler, Node running as PID 1 in Docker ignores SIGTERM.
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Real-Time Task Manager API')
    .setDescription('REST API for managing tasks and their statuses.')
    .setVersion('1.0')
    .build();

  const documentFactory = () =>
    SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup(`${API_PREFIX}/docs`, app, documentFactory);

  const port = PortSchema.parse(process.env.PORT || undefined);
  await app.listen(port);

  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${API_PREFIX}`,
  );
}

bootstrap().catch((error: unknown) => {
  Logger.error(error, 'Bootstrap');
  process.exit(1);
});
