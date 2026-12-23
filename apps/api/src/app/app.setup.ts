import {
  BadRequestException,
  HttpStatus,
  INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { SameOriginIoAdapter } from './websocket/same-origin-io.adapter';
import { ValidationError } from '@task-manager/contracts';

export const API_PREFIX = 'api';

export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useWebSocketAdapter(new SameOriginIoAdapter(app));
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) =>
        new BadRequestException({
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: 'Validation failed',
          errors: issues.map((issue) => {
            const field = issue.path?.[0];

            return {
              field: typeof field === 'string' ? field : null,
              message: issue.message,
            };
          }),
        } satisfies ValidationError),
    }),
  );
}
