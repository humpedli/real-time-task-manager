import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { type Task, TaskStatus } from '@task-manager/contracts';
import { TasksApiService } from './tasks-api.service';
import { TasksStore } from './tasks.store';

describe('TasksStore', () => {
  let store: TasksStore;

  const api = {
    findAll: vi.fn<TasksApiService['findAll']>(),
    create: vi.fn<TasksApiService['create']>(),
    update: vi.fn<TasksApiService['update']>(),
  };

  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: 'Check shelf labels for accuracy.',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };

  function loadTasks(...tasks: Task[]) {
    api.findAll.mockReturnValue(of(tasks));
    store.load();
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [TasksStore, { provide: TasksApiService, useValue: api }],
    });
    store = TestBed.inject(TasksStore);
  });

  describe('load', () => {
    it('should expose loaded tasks without pending changes', () => {
      loadTasks(task);

      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
      expect(store.loading()).toBe(false);
      expect(store.error()).toBeNull();
    });

    it('should indicate loading until the request completes', () => {
      const response = new Subject<Task[]>();
      api.findAll.mockReturnValue(response);

      store.load();
      expect(store.loading()).toBe(true);

      response.next([]);
      response.complete();
      expect(store.loading()).toBe(false);
      expect(store.tasks()).toEqual([]);
    });

    it('should stop loading and report a failed request', () => {
      api.findAll.mockReturnValue(throwError(() => new Error()));

      store.load();

      expect(store.error()).toBe('Failed to load tasks.');
      expect(store.loading()).toBe(false);
      expect(store.tasks()).toEqual([]);
    });

    it('should clear the previous error as soon as a retry starts', () => {
      const retry = new Subject<Task[]>();
      api.findAll
        .mockReturnValueOnce(throwError(() => new Error()))
        .mockReturnValueOnce(retry);

      store.load();
      expect(store.error()).not.toBeNull();

      store.load();
      expect(store.error()).toBeNull();
      retry.next([task]);
      retry.complete();
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });
  });

  describe('create', () => {
    const request = { title: task.title };
    const existing = { ...task, id: 105 };

    it('should prepend the saved task only after the server responds', async () => {
      loadTasks(existing);
      const response = new Subject<Task>();
      api.create.mockReturnValue(response);

      const result = firstValueFrom(store.create(request));
      expect(api.create).toHaveBeenCalledExactlyOnceWith(request);
      expect(store.tasks()).toEqual([{ ...existing, pending: false }]);

      response.next(task);
      expect(await result).toEqual(task);
      expect(store.tasks()).toEqual([
        { ...task, pending: false },
        { ...existing, pending: false },
      ]);
    });

    it('should preserve a newer version received before the create response', async () => {
      const newer = { ...task, title: 'Updated title', version: 2 };
      loadTasks(newer);
      api.create.mockReturnValue(of(task));

      await firstValueFrom(store.create(request));

      expect(store.tasks()).toEqual([{ ...newer, pending: false }]);
    });

    it('should propagate the error without changing the existing tasks', async () => {
      loadTasks(existing);
      const error = new Error('Failed to create task');
      api.create.mockReturnValue(throwError(() => error));

      await expect(firstValueFrom(store.create(request))).rejects.toBe(error);
      expect(store.tasks()).toEqual([{ ...existing, pending: false }]);
    });
  });

  describe('update', () => {
    const request = { title: 'Check prices', version: task.version };
    const saved = { ...task, title: request.title, version: 2 };

    it('should return the saved task and replace only the matching task', async () => {
      const other = { ...task, id: 107 };
      loadTasks(other, task);
      api.update.mockReturnValue(of(saved));

      const result = await firstValueFrom(store.update(task.id, request));

      expect(api.update).toHaveBeenCalledWith(task.id, request);
      expect(result).toEqual(saved);
      expect(store.tasks()).toEqual([
        { ...other, pending: false },
        { ...saved, pending: false },
      ]);
    });

    it.each([1, 2])(
      'should ignore a response at version %i when version 2 is already stored',
      async (version) => {
        loadTasks(saved);
        api.update.mockReturnValue(of({ ...task, version }));

        await firstValueFrom(store.update(task.id, request));

        expect(store.tasks()).toEqual([{ ...saved, pending: false }]);
      },
    );

    it('should prepend a saved task missing from the store', async () => {
      const other = { ...task, id: 107 };
      loadTasks(other);
      api.update.mockReturnValue(of(saved));

      await firstValueFrom(store.update(task.id, request));

      expect(store.tasks()).toEqual([
        { ...saved, pending: false },
        { ...other, pending: false },
      ]);
    });

    it('should propagate errors and preserve the stored task', async () => {
      loadTasks(task);
      const error = new Error('Conflict');
      api.update.mockReturnValue(throwError(() => error));

      await expect(firstValueFrom(store.update(task.id, request))).rejects.toBe(
        error,
      );
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });
  });

  describe('moveTask', () => {
    const status = TaskStatus.DONE;
    const saved = { ...task, status, version: 2 };

    it('should show the pending move immediately and then apply the saved version', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValue(response);

      store.moveTask(task, status);

      expect(api.update).toHaveBeenCalledWith(task.id, {
        status,
        version: task.version,
      });
      expect(store.tasks()).toEqual([{ ...task, status, pending: true }]);

      response.next(saved);
      response.complete();
      expect(store.tasks()).toEqual([{ ...saved, pending: false }]);
      expect(store.error()).toBeNull();
    });

    it('should roll back a failed move and allow a retry', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValueOnce(response).mockReturnValueOnce(of(saved));

      store.moveTask(task, status);
      expect(store.tasks()).toEqual([{ ...task, status, pending: true }]);

      response.error(new Error('Conflict'));
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
      expect(store.error()).toBe('Failed to move task.');

      store.moveTask(task, status);
      expect(store.tasks()).toEqual([{ ...saved, pending: false }]);
    });

    it('should skip a move to the current status', () => {
      loadTasks(task);
      store.moveTask(task, task.status);

      expect(api.update).not.toHaveBeenCalled();
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });

    it('should ignore another move of the same pending task', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValue(response);

      store.moveTask(task, status);
      store.moveTask(task, TaskStatus.IN_PROGRESS);

      expect(api.update).toHaveBeenCalledTimes(1);
      expect(store.tasks()).toEqual([{ ...task, status, pending: true }]);
      response.complete();
    });

    it('should keep moves independent when the second request finishes first', () => {
      const other = { ...task, id: 107 };
      loadTasks(task, other);
      const first = new Subject<Task>();
      const second = new Subject<Task>();
      api.update.mockReturnValueOnce(first).mockReturnValueOnce(second);

      store.moveTask(task, status);
      store.moveTask(other, TaskStatus.IN_PROGRESS);

      second.error(new Error('Conflict'));
      expect(store.tasks()).toEqual([
        { ...task, status, pending: true },
        { ...other, pending: false },
      ]);

      first.next(saved);
      first.complete();
      expect(store.tasks()).toEqual([
        { ...saved, pending: false },
        { ...other, pending: false },
      ]);
    });
  });
});
