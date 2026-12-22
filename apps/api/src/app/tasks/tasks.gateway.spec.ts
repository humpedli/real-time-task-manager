import type { INestApplication } from '@nestjs/common';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { type Task, TaskEvent, TaskStatus } from '@task-manager/contracts';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TasksGateway } from './tasks.gateway';

describe('TasksGateway', () => {
  let app: INestApplication;
  let events: EventEmitter2;
  const clients: Socket[] = [];
  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: 'Check the prices',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [TasksGateway],
    }).compile();

    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    events = app.get(EventEmitter2);
    const url = await app.getUrl();

    for (let i = 0; i < 2; i++) {
      const client = io(url, {
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
        autoConnect: false,
      });
      clients.push(client);
      await new Promise<void>((resolve, reject) => {
        client.once('connect', resolve);
        client.once('connect_error', reject);
        client.connect();
      });
    }
  });

  afterAll(async () => {
    for (const client of clients) client.disconnect();
    await app?.close();
  });

  it.each([
    { event: TaskEvent.CREATED, payload: task },
    {
      event: TaskEvent.UPDATED,
      payload: {
        ...task,
        status: TaskStatus.DONE,
        version: 2,
        updatedAt: '2026-12-19T11:00:00.000Z',
      },
    },
    { event: TaskEvent.DELETED, payload: { id: task.id } },
  ])(
    'should broadcast $event to both WebSocket clients',
    async ({ event, payload }) => {
      const messages = clients.map(
        (client) =>
          new Promise<unknown>((resolve) => client.once(event, resolve)),
      );

      events.emit(event, payload);

      await expect(Promise.all(messages)).resolves.toEqual([payload, payload]);
    },
  );
});
