import {
  ConflictException,
  INestApplication,
  NotFoundException,
} from '@nestjs/common';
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
import {
  Task,
  TaskStatus,
  TaskVersionConflictSchema,
  ValidationErrorSchema,
} from '@task-manager/contracts';

describe('TasksController', () => {
  let app: INestApplication;
  let url: string;

  const tasksService = {
    create: vi.fn<TasksService['create']>(),
    findAll: vi.fn<TasksService['findAll']>(),
    findOne: vi.fn<TasksService['findOne']>(),
    update: vi.fn<TasksService['update']>(),
    remove: vi.fn<TasksService['remove']>(),
  };

  const updatedTask: Task = {
    id: 1,
    title: 'My task',
    description: 'My description',
    status: TaskStatus.IN_PROGRESS,
    version: 2,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T11:00:00.000Z',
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

  async function expectValidationError(
    response: Response,
    field: string | null,
  ): Promise<void> {
    expect(response.status).toBe(400);

    const body = ValidationErrorSchema.parse(await response.json());

    expect(body.errors).toContainEqual({
      field,
      message: expect.any(String),
    });
  }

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

  describe('GET /api/tasks/:id', () => {
    it('should return one task', async () => {
      tasksService.findOne.mockResolvedValue(updatedTask);

      const response = await fetch(`${url}/1`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(updatedTask);
      expect(tasksService.findOne).toHaveBeenCalledOnce();
    });

    it('should return 404 when the task does not exist', async () => {
      tasksService.findOne.mockRejectedValue(
        new NotFoundException('Task with ID 999 not found.'),
      );

      const response = await fetch(`${url}/999`);

      expect(response.status).toBe(404);

      expect(await response.json()).toMatchObject({
        statusCode: 404,
      });
    });

    it.each(['abc', '0', '-1', '1.5', '2147483648'])(
      'should reject invalid task ID "%s"',
      async (id) => {
        const response = await fetch(`${url}/${id}`);

        await expectValidationError(response, 'id');

        expect(tasksService.findOne).not.toHaveBeenCalled();
      },
    );
  });

  describe('POST /api/tasks', () => {
    const createdTask: Task = {
      id: 1,
      title: 'My task',
      description: '',
      status: TaskStatus.TODO,
      version: 1,
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    };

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
      tasksService.create.mockResolvedValue(createdTask);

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
      { name: 'NUL in title', body: { title: 'a\0b' }, field: 'title' },
      {
        name: 'NUL in description',
        body: { title: 'Valid', description: 'a\0b' },
        field: 'description',
      },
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

      await expectValidationError(response, field);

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
      tasksService.create.mockResolvedValue({ ...createdTask, ...body });

      const response = await postTask(body);

      expect(response.status).toBe(201);
      expect(tasksService.create).toHaveBeenCalledExactlyOnceWith(body);
    });
  });

  describe('PATCH /api/tasks/:id', () => {
    const validRequest = {
      status: TaskStatus.IN_PROGRESS,
      version: 1,
    };

    function patchTask(id: number | string, body: unknown) {
      return fetch(`${url}/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    }

    it('should partially update a task', async () => {
      tasksService.update.mockResolvedValue(updatedTask);

      const response = await patchTask(1, validRequest);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(updatedTask);

      expect(tasksService.update).toHaveBeenCalledExactlyOnceWith(
        1,
        validRequest,
      );
    });

    it.each(['abc', '0', '-1', '1.5', '2147483648'])(
      'should reject invalid task ID "%s"',
      async (id) => {
        const response = await patchTask(id, validRequest);

        await expectValidationError(response, 'id');

        expect(tasksService.update).not.toHaveBeenCalled();
      },
    );

    it.each([
      {
        name: 'NUL in title',
        body: { title: 'a\0b', version: 1 },
        field: 'title',
      },
      {
        name: 'NUL in description',
        body: { title: 'Valid', description: 'a\0b', version: 1 },
        field: 'description',
      },
      {
        name: 'missing version',
        body: { title: 'Updated task' },
        field: 'version',
      },
      {
        name: 'zero version',
        body: { title: 'Updated task', version: 0 },
        field: 'version',
      },
      {
        name: 'negative version',
        body: { title: 'Updated task', version: -1 },
        field: 'version',
      },
      {
        name: 'decimal version',
        body: { title: 'Updated task', version: 1.5 },
        field: 'version',
      },
      {
        name: 'string version',
        body: { title: 'Updated task', version: '1' },
        field: 'version',
      },
      {
        name: 'version without changes',
        body: { version: 1 },
        field: null,
      },
      {
        name: 'whitespace-only title',
        body: { title: '   ', version: 1 },
        field: 'title',
      },
      {
        name: 'invalid status',
        body: { status: 'INVALID', version: 1 },
        field: 'status',
      },
      {
        name: 'client-provided ID',
        body: { id: 999, title: 'Updated task', version: 1 },
        field: null,
      },
    ])('should reject $name', async ({ body, field }) => {
      const response = await patchTask(1, body);

      await expectValidationError(response, field);

      expect(tasksService.update).not.toHaveBeenCalled();
    });

    it('should return 404 when the task does not exist', async () => {
      tasksService.update.mockRejectedValue(
        new NotFoundException('Task with ID 999 not found.'),
      );

      const response = await patchTask(999, validRequest);

      expect(response.status).toBe(404);

      expect(await response.json()).toMatchObject({
        statusCode: 404,
      });
    });

    it('should return 409 with the current task on version conflict', async () => {
      tasksService.update.mockRejectedValue(
        new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          message: 'This task has been modified by another user.',
          code: 'TASK_VERSION_CONFLICT',
          currentTask: updatedTask,
        }),
      );

      const response = await patchTask(1, validRequest);

      expect(response.status).toBe(409);

      const body = TaskVersionConflictSchema.parse(await response.json());

      expect(body.currentTask).toEqual(updatedTask);
    });
  });

  describe('DELETE /api/tasks/:id', () => {
    function deleteTask(id: number | string, version?: number | string) {
      const endpoint = new URL(`${url}/${id}`);

      if (version !== undefined) {
        endpoint.searchParams.set('version', String(version));
      }

      return fetch(endpoint, {
        method: 'DELETE',
      });
    }

    it('should delete a task and return 204 with no content', async () => {
      tasksService.remove.mockResolvedValue(undefined);

      const response = await deleteTask(1, 3);

      expect(response.status).toBe(204);
      expect(await response.text()).toBe('');

      expect(tasksService.remove).toHaveBeenCalledExactlyOnceWith(1, 3);
    });

    it('should reject an invalid task ID', async () => {
      const response = await deleteTask('abc', 1);

      await expectValidationError(response, 'id');

      expect(tasksService.remove).not.toHaveBeenCalled();
    });

    it.each([
      { name: 'missing', version: undefined },
      { name: 'empty', version: '' },
      { name: 'zero', version: 0 },
      { name: 'negative', version: -1 },
      { name: 'decimal', version: 1.5 },
      { name: 'non-numeric', version: 'abc' },
      { name: 'out-of-range', version: 2147483648 },
    ])('should reject a $name version', async ({ version }) => {
      const response = await deleteTask(1, version);

      await expectValidationError(response, 'version');

      expect(tasksService.remove).not.toHaveBeenCalled();
    });

    it('should return 404 when the task does not exist', async () => {
      tasksService.remove.mockRejectedValue(
        new NotFoundException('Task with ID 999 not found.'),
      );

      const response = await deleteTask(999, 1);

      expect(response.status).toBe(404);

      expect(await response.json()).toMatchObject({
        statusCode: 404,
      });
    });

    it('should return 409 with the current task on version conflict', async () => {
      tasksService.remove.mockRejectedValue(
        new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          message: 'This task has been modified by another user.',
          code: 'TASK_VERSION_CONFLICT',
          currentTask: updatedTask,
        }),
      );

      const response = await deleteTask(1, 1);

      expect(response.status).toBe(409);

      const body = TaskVersionConflictSchema.parse(await response.json());

      expect(body.currentTask).toEqual(updatedTask);
    });
  });
});
