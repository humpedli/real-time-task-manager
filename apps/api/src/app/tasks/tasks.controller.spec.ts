import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { setupApp } from '../app.setup';
import { Task, TaskStatus } from '@task-manager/contracts';

describe('TasksController', () => {
  let app: INestApplication;
  let url: string;

  const tasksService = {
    create: vi.fn(),
    findAll: vi.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TasksController],
      providers: [
        {
          provide: TasksService,
          useValue: tasksService,
        },
      ],
    }).compile();

    app = module.createNestApplication();

    setupApp(app);

    await app.listen(0, '127.0.0.1');

    url = `${await app.getUrl()}/api/tasks`;
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/tasks', () => {
    function postTask(body: unknown) {
      return fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    }

    it('should create a task with a trimmed title', async () => {
      tasksService.create.mockResolvedValue({
        id: 1,
        title: 'My task',
        description: '',
        status: 'TODO',
        version: 1,
        createdAt: '2026-12-19T10:00:00.000Z',
        updatedAt: '2026-12-19T10:00:00.000Z',
      });

      const response = await postTask({
        title: '  My task  ',
      });

      expect(response.status).toBe(201);

      expect(tasksService.create).toHaveBeenCalledExactlyOnceWith({
        title: 'My task',
      });

      expect(await response.json()).toMatchObject({
        id: 1,
        title: 'My task',
        status: 'TODO',
      });
    });

    it.each([
      {
        name: 'missing title',
        body: {},
        field: 'title',
      },
      {
        name: 'empty title',
        body: { title: '' },
        field: 'title',
      },
      {
        name: 'whitespace-only title',
        body: { title: '   ' },
        field: 'title',
      },
      {
        name: 'numeric title',
        body: { title: 123 },
        field: 'title',
      },
      {
        name: 'invalid status',
        body: { title: 'My task', status: 'INVALID' },
        field: 'status',
      },
      {
        name: 'client-provided id',
        body: { title: 'My task', id: 999 },
        field: null,
      },
      {
        name: 'client-provided version',
        body: { title: 'My task', version: 100 },
        field: null,
      },
      {
        name: 'client-provided id and version',
        body: { title: 'My task', id: 999, version: 100 },
        field: null,
      },
      {
        name: 'title exceeding 255 characters',
        body: { title: 'a'.repeat(256) },
        field: 'title',
      },
      {
        name: 'description exceeding 2000 characters',
        body: {
          title: 'My task',
          description: 'a'.repeat(2001),
        },
        field: 'description',
      },
    ])('should reject $name', async ({ body, field }) => {
      const response = await postTask(body);

      expect(response.status).toBe(400);

      expect(await response.json()).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        errors: expect.arrayContaining([
          {
            field,
            message: expect.any(String),
          },
        ]),
      });

      expect(tasksService.create).not.toHaveBeenCalled();
    });

    it.each([
      {
        name: '255-character title',
        body: { title: 'a'.repeat(255) },
      },
      {
        name: '2000-character description',
        body: {
          title: 'My task',
          description: 'a'.repeat(2000),
        },
      },
    ])('should accept a $name', async ({ body }) => {
      tasksService.create.mockResolvedValue({ id: 1, ...body });

      const response = await postTask(body);

      expect(response.status).toBe(201);
      expect(tasksService.create).toHaveBeenCalledExactlyOnceWith(body);
    });
  });

  describe('GET /api/tasks', () => {
    it('should return all tasks', async () => {
      const tasks: Task[] = [
        {
          id: 2,
          title: 'Second task',
          description: '',
          status: TaskStatus.IN_PROGRESS,
          version: 1,
          createdAt: '2026-12-19T11:00:00.000Z',
          updatedAt: '2026-12-19T11:00:00.000Z',
        },
        {
          id: 1,
          title: 'First task',
          description: '',
          status: TaskStatus.TODO,
          version: 1,
          createdAt: '2026-12-19T10:00:00.000Z',
          updatedAt: '2026-12-19T10:00:00.000Z',
        },
      ];

      tasksService.findAll.mockResolvedValue(tasks);

      const response = await fetch(url);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(tasks);
      expect(tasksService.findAll).toHaveBeenCalledOnce();
    });
  });
});
