import { HttpStatus } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { expect, it, vi } from 'vitest';
import { HealthController } from './health.controller';

it('reports 503 when the database query fails', async () => {
  const dataSource = new DataSource({ type: 'postgres' });
  vi.spyOn(dataSource, 'query').mockRejectedValue(new Error('Connection lost'));
  const controller = new HealthController(dataSource);

  await expect(controller.check()).rejects.toMatchObject({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Database unavailable',
  });
});
