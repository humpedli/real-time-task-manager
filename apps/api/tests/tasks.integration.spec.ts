import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  type Task,
  TaskEvent,
  TaskSchema,
  TaskStatus,
  TaskVersionConflictSchema,
  type UpdateTaskRequest,
} from '@task-manager/contracts';
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { io } from 'socket.io-client';
import { DataSource } from 'typeorm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AppModule } from '../src/app/app.module';
import { API_PREFIX, setupApp } from '../src/app/app.setup';
import { TaskEntity } from '../src/app/tasks/task.entity';

describe('Tasks API with PostgreSQL', () => {
  let postgres: StartedPostgreSqlContainer;
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    postgres = await new PostgreSqlContainer('postgres:19-alpine')
      .withDatabase('tasks_integration')
      .start();

    const config = new ConfigService({
      POSTGRES_HOST: postgres.getHost(),
      POSTGRES_PORT: String(postgres.getPort()),
      POSTGRES_USER: postgres.getUsername(),
      POSTGRES_PASSWORD: postgres.getPassword(),
      POSTGRES_DB: postgres.getDatabase(),
      RUN_MIGRATIONS: 'true',
    });

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(config)
      .compile();

    app = module.createNestApplication();
    // Never clear a database outside this test container.
    expect(app.get(DataSource).options).toMatchObject({
      type: 'postgres',
      host: postgres.getHost(),
      port: postgres.getPort(),
      database: postgres.getDatabase(),
    });

    setupApp(app);
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/${API_PREFIX}/tasks`;
  }, 120_000);

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await postgres?.stop();
    }
  }, 30_000);

  beforeEach(async () => {
    await app.get(DataSource).getRepository(TaskEntity).clear();
  });

  async function createTask(title = 'Review shelf labels') {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    expect(response.status).toBe(201);
    return TaskSchema.parse(await response.json());
  }

  it('rejects NUL characters before writing to PostgreSQL', async () => {
    const task = await createTask();
    for (const [method, endpoint, body] of [
      ['POST', url, { title: 'a\0b' }],
      [
        'PATCH',
        url + '/' + task.id,
        { description: 'a\0b', version: task.version },
      ],
    ] as const) {
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      expect(response.status).toBe(400);
    }
    expect(await listTasks()).toEqual([task]);
  });

  async function listTasks() {
    const response = await fetch(url);
    expect(response.status).toBe(200);
    return TaskSchema.array().parse(await response.json());
  }

  function updateTask(id: number, request: UpdateTaskRequest) {
    return fetch(`${url}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  }

  function deleteTask(task: Task) {
    return fetch(`${url}/${task.id}?version=${task.version}`, {
      method: 'DELETE',
    });
  }

  it('reports healthy when the database is reachable', async () => {
    const response = await fetch(new URL('health', url));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('broadcasts each saved change to a WebSocket client in order', async () => {
    const client = io(new URL(url).origin, {
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
    });
    const received = vi.fn();
    client.onAny(received);

    try {
      await new Promise<void>((resolve, reject) => {
        client.once('connect', resolve);
        client.once('connect_error', reject);
        client.connect();
      });

      const task = await createTask();
      const response = await updateTask(task.id, {
        version: task.version,
        status: TaskStatus.DONE,
      });
      expect(response.status).toBe(200);
      const updated = TaskSchema.parse(await response.json());
      expect((await deleteTask(updated)).status).toBe(204);

      await vi.waitFor(() => {
        expect(received.mock.calls).toEqual([
          [TaskEvent.CREATED, task],
          [TaskEvent.UPDATED, updated],
          [TaskEvent.DELETED, { id: task.id }],
        ]);
      });
    } finally {
      client.disconnect();
    }
  });

  it('persists the defaults in the migrated database', async () => {
    const task = await createTask();
    expect(task).toMatchObject({
      title: 'Review shelf labels',
      status: TaskStatus.TODO,
      description: '',
      version: 1,
    });
    expect(await listTasks()).toEqual([task]);
  });

  it('lists tasks in descending ID order', async () => {
    const first = await createTask('First');
    const second = await createTask('Second');
    expect(await listTasks()).toEqual([second, first]);
  });

  it('updates only the requested fields and increments the version', async () => {
    const task = await createTask();
    const response = await updateTask(task.id, {
      version: task.version,
      status: TaskStatus.DONE,
    });
    expect(response.status).toBe(200);
    const saved = TaskSchema.parse(await response.json());
    expect(saved).toEqual({
      ...task,
      status: TaskStatus.DONE,
      version: 2,
      updatedAt: expect.any(String),
    });
    expect(await listTasks()).toEqual([saved]);
  });

  it('deletes the row and returns 404 on a second delete', async () => {
    const task = await createTask();
    expect((await deleteTask(task)).status).toBe(204);
    expect(await app.get(DataSource).getRepository(TaskEntity).count()).toBe(0);
    expect((await deleteTask(task)).status).toBe(404);
  });

  it('rejects a stale delete and returns the current task', async () => {
    const task = await createTask();
    const update = await updateTask(task.id, {
      version: task.version,
      title: 'Revised',
    });
    expect(update.status).toBe(200);
    const saved = TaskSchema.parse(await update.json());
    const response = await deleteTask(task);
    expect(response.status).toBe(409);
    expect(
      TaskVersionConflictSchema.parse(await response.json()).currentTask,
    ).toEqual(saved);
    expect(await listTasks()).toEqual([saved]);
  });

  it('accepts exactly one concurrent PATCH for the same version', async () => {
    const task = await createTask();
    const [winner, loser] = (
      await Promise.all([
        updateTask(task.id, { version: task.version, title: 'First edit' }),
        updateTask(task.id, { version: task.version, title: 'Second edit' }),
      ])
    ).sort((a, b) => a.status - b.status);

    expect(winner.status).toBe(200);
    expect(loser.status).toBe(409);
    const saved = TaskSchema.parse(await winner.json());
    expect(saved.version).toBe(2);
    expect(['First edit', 'Second edit']).toContain(saved.title);
    expect(
      TaskVersionConflictSchema.parse(await loser.json()).currentTask,
    ).toEqual(saved);
    expect(await listTasks()).toEqual([saved]);
  });

  it('allows only one of a concurrent PATCH and DELETE to succeed', async () => {
    const task = await createTask();
    const [update, removal] = await Promise.all([
      updateTask(task.id, { version: task.version, title: 'Revised' }),
      deleteTask(task),
    ]);

    if (removal.status === 204) {
      expect(update.status).toBe(404);
      expect(await listTasks()).toEqual([]);
    } else {
      expect(update.status).toBe(200);
      expect(removal.status).toBe(409);
      const saved = TaskSchema.parse(await update.json());
      expect(await listTasks()).toEqual([saved]);
    }
  });
});
