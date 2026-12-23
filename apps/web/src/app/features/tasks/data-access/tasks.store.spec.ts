import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import {
  type Task,
  TaskEvent,
  TaskStatus,
  type TaskVersionConflict,
} from '@task-manager/contracts';
import { NotificationService } from '../../../core/notifications/notification.service';
import { TasksApiService } from './tasks-api.service';
import type { TaskWebSocketEvent } from '../models/task-websocket-event.type';
import { TasksWebSocketService } from './tasks-websocket.service';
import { TasksStore } from './tasks.store';
import { makeTask } from '../testing/make-task';

describe('TasksStore', () => {
  let store: TasksStore;
  let connected$: Subject<void>;
  const notifications = {
    info: vi.fn<NotificationService['info']>(),
    warn: vi.fn<NotificationService['warn']>(),
    error: vi.fn<NotificationService['error']>(),
  };
  let events$: Subject<TaskWebSocketEvent>;

  const api = {
    findOne: vi.fn<TasksApiService['findOne']>(),
    findAll: vi.fn<TasksApiService['findAll']>(),
    create: vi.fn<TasksApiService['create']>(),
    remove: vi.fn<TasksApiService['remove']>(),
    update: vi.fn<TasksApiService['update']>(),
  };

  const task = makeTask();

  function loadTasks(...tasks: Task[]) {
    api.findAll.mockReturnValue(of(tasks));
    store.load();
  }

  beforeEach(() => {
    vi.resetAllMocks();
    connected$ = new Subject<void>();
    events$ = new Subject<TaskWebSocketEvent>();
    TestBed.configureTestingModule({
      providers: [
        TasksStore,
        { provide: NotificationService, useValue: notifications },
        { provide: TasksWebSocketService, useValue: { events$, connected$ } },
        { provide: TasksApiService, useValue: api },
      ],
    });
    store = TestBed.inject(TasksStore);
  });

  describe('WebSocket events', () => {
    const other = { ...task, id: 105 };
    const updated = { ...task, version: 2, status: TaskStatus.DONE };

    it('only tracks the requested task on a direct link', () => {
      api.findOne.mockReturnValue(of(task));
      store.loadOne(task.id);
      events$.next({ event: TaskEvent.CREATED, data: other });
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      connected$.next();

      expect(store.tasks()).toEqual([{ ...updated, pending: false }]);
      expect(api.findOne.mock.calls).toEqual([[task.id], [task.id]]);
      expect(api.findAll).not.toHaveBeenCalled();
    });

    it('refreshes the whole list on reconnect while a detail is open', () => {
      const removed = makeTask({ id: 107 });
      const created = makeTask({ id: 108 });
      loadTasks(task, other, removed);
      api.findOne.mockReturnValue(of(other));
      store.loadOne(other.id);
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      expect(store.tasks()[0].version).toBe(updated.version);

      const latest = { ...updated, version: 3, title: 'Changed offline' };
      api.findAll.mockReturnValueOnce(of([created, latest, other]));
      connected$.next();

      expect(store.tasks()).toEqual([
        { ...created, pending: false },
        { ...latest, pending: false },
        { ...other, pending: false },
      ]);
      expect(api.findAll).toHaveBeenCalledTimes(2);
      expect(api.findOne).toHaveBeenCalledExactlyOnceWith(other.id);
    });

    it('ignores events and connections before the first page loads', () => {
      events$.next({ event: TaskEvent.CREATED, data: other });
      connected$.next();
      expect(store.tasks()).toEqual([]);
      expect(api.findAll).not.toHaveBeenCalled();
      expect(api.findOne).not.toHaveBeenCalled();
    });

    it('tracks only the detail if the first list request was cancelled', () => {
      const response = new Subject<Task[]>();
      api.findAll.mockReturnValue(response);
      store.load();
      api.findOne.mockReturnValue(of(other));
      store.loadOne(other.id);
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      connected$.next();

      expect(response.observed).toBe(false);
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
      expect(api.findAll).toHaveBeenCalledOnce();
      expect(api.findOne).toHaveBeenCalledTimes(2);
    });

    it('should prepend a newly created task', () => {
      loadTasks(other);
      events$.next({ event: TaskEvent.CREATED, data: task });
      expect(store.tasks()).toEqual([
        { ...task, pending: false },
        { ...other, pending: false },
      ]);
    });

    it('should update only the matching task in place', () => {
      loadTasks(other, task);
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      expect(store.tasks()).toEqual([
        { ...other, pending: false },
        { ...updated, pending: false },
      ]);
    });

    it('should remove only the deleted task', () => {
      loadTasks(task, other);
      events$.next({ event: TaskEvent.DELETED, data: { id: task.id } });
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it.each([1, 2])(
      'should ignore version %i when version 2 is already stored',
      (version) => {
        loadTasks(updated);
        events$.next({ event: TaskEvent.UPDATED, data: { ...task, version } });
        expect(store.tasks()).toEqual([{ ...updated, pending: false }]);
      },
    );

    it.each(['HTTP', 'WebSocket'])(
      'should keep a single task when %s arrives first',
      async (first) => {
        loadTasks();
        const response = new Subject<Task>();
        api.create.mockReturnValue(response);
        const saved = firstValueFrom(store.create({ title: task.title }));
        const broadcast = () =>
          events$.next({ event: TaskEvent.CREATED, data: task });

        if (first === 'HTTP') {
          response.next(task);
          broadcast();
        } else {
          broadcast();
          response.next(task);
        }

        await saved;
        expect(store.tasks()).toEqual([{ ...task, pending: false }]);
      },
    );

    it('should stop listening when the store is destroyed', () => {
      loadTasks(task);
      TestBed.resetTestingModule();
      events$.next({ event: TaskEvent.DELETED, data: { id: task.id } });
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });
  });

  describe('late responses and events after deletion', () => {
    const other = { ...task, id: 105 };
    const updated = { ...task, version: 2, status: TaskStatus.DONE };

    it('should ignore a late POST response even if the task was never visible', async () => {
      loadTasks(other);
      const response = new Subject<Task>();
      api.create.mockReturnValue(response);
      const saved = firstValueFrom(store.create({ title: task.title }));

      events$.next({ event: TaskEvent.DELETED, data: { id: task.id } });
      response.next(task);

      await expect(saved).resolves.toEqual(task);
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it.each(['during', 'after'])(
      'should ignore a late PATCH %s reconnect when the deletion event was missed',
      async (timing) => {
        loadTasks(task, other);
        const response = new Subject<Task>();
        api.update.mockReturnValue(response);
        const saved = firstValueFrom(
          store.update(task.id, {
            version: task.version,
            status: updated.status,
          }),
        );

        const snapshot = new Subject<Task[]>();
        api.findAll.mockReturnValueOnce(snapshot);
        connected$.next();
        if (timing === 'during') response.next(updated);
        snapshot.next([other]);
        if (timing === 'after') response.next(updated);

        await expect(saved).resolves.toEqual(updated);
        expect(store.tasks()).toEqual([{ ...other, pending: false }]);
      },
    );

    it('should ignore a late PATCH response after a WebSocket deletion and reconnect', async () => {
      loadTasks(task, other);
      const response = new Subject<Task>();
      api.update.mockReturnValue(response);
      const saved = firstValueFrom(
        store.update(task.id, {
          version: task.version,
          status: updated.status,
        }),
      );

      events$.next({ event: TaskEvent.UPDATED, data: updated });
      events$.next({ event: TaskEvent.DELETED, data: { id: task.id } });
      api.findAll.mockReturnValueOnce(of([other]));
      connected$.next();
      response.next(updated);

      await expect(saved).resolves.toEqual(updated);
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it.each([
      { event: TaskEvent.CREATED, data: task },
      { event: TaskEvent.UPDATED, data: updated },
    ] as const)(
      'should ignore a late $event after a successful HTTP DELETE',
      async ({ event, data }) => {
        loadTasks(task, other);
        api.remove.mockReturnValue(of(undefined));
        await firstValueFrom(store.remove(task.id, task.version));

        events$.next({ event, data });

        expect(store.tasks()).toEqual([{ ...other, pending: false }]);
      },
    );

    it('should filter a previously deleted task from a stale reconnect snapshot', () => {
      loadTasks(task);
      events$.next({ event: TaskEvent.DELETED, data: { id: task.id } });
      api.findAll.mockReturnValueOnce(of([updated, other]));

      connected$.next();

      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });
  });

  describe('load', () => {
    it('should keep loading when a connection replaces the initial request', () => {
      const first = new Subject<Task[]>();
      const second = new Subject<Task[]>();
      api.findAll.mockReturnValueOnce(first).mockReturnValueOnce(second);
      store.load();
      connected$.next();

      expect(first.observed).toBe(false);
      expect(store.loading()).toBe(true);
      second.next([task]);
      second.complete();
      expect(store.loading()).toBe(false);
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });

    it('should preserve tasks after a failed refresh and retry on the next connection', () => {
      loadTasks(task);
      const refresh = new Subject<Task[]>();
      api.findAll.mockReturnValueOnce(refresh).mockReturnValueOnce(of([]));
      connected$.next();
      expect(store.loading()).toBe(false);
      refresh.error(new Error('Offline'));

      expect(store.error()).toBeNull();
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
      expect(store.syncFailed()).toBe(true);
      connected$.next();
      expect(store.syncFailed()).toBe(false);
      expect(store.tasks()).toEqual([]);
    });

    it('should treat a previously loaded empty list as a background refresh', () => {
      loadTasks();
      api.findAll.mockReturnValue(throwError(() => new Error()));
      connected$.next();

      expect(store.error()).toBeNull();
      expect(store.syncFailed()).toBe(true);
    });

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
      expect(notifications.warn).not.toHaveBeenCalled();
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

  describe('changes during a pending GET', () => {
    const updated = { ...task, version: 2, status: TaskStatus.DONE };
    const other = { ...task, id: 105 };
    let response: Subject<Task[]>;

    beforeEach(() => {
      response = new Subject<Task[]>();
    });

    function startLoad() {
      api.findAll.mockReturnValueOnce(response);
      store.load();
    }

    function finishLoad(...snapshot: Task[]) {
      response.next(snapshot);
      response.complete();
    }

    it('accepts all events while loading the first list after a direct link', () => {
      api.findOne.mockReturnValue(of(other));
      store.loadOne(other.id);
      startLoad();

      const created = makeTask({ id: 107 });
      const deleted = makeTask({ id: 108 });
      events$.next({ event: TaskEvent.CREATED, data: created });
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      events$.next({ event: TaskEvent.DELETED, data: { id: deleted.id } });
      finishLoad(task, other, deleted);

      expect(store.tasks()).toEqual([
        { ...created, pending: false },
        { ...updated, pending: false },
        { ...other, pending: false },
      ]);
    });

    it('should merge a WebSocket creation into the initial snapshot without another GET', () => {
      startLoad();
      events$.next({ event: TaskEvent.CREATED, data: task });
      finishLoad(other);

      expect(store.tasks()).toEqual([
        { ...task, pending: false },
        { ...other, pending: false },
      ]);
      expect(api.findAll).toHaveBeenCalledOnce();
    });

    it('should retain a successful POST without a WebSocket echo', async () => {
      startLoad();
      api.create.mockReturnValue(of(task));
      await firstValueFrom(store.create({ title: task.title }));
      finishLoad();

      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });

    it('should retain a successful PATCH when the GET returns an older version', async () => {
      loadTasks(task);
      startLoad();
      api.update.mockReturnValue(of(updated));
      await firstValueFrom(
        store.update(task.id, {
          version: task.version,
          status: updated.status,
        }),
      );
      finishLoad(task);

      expect(store.tasks()).toEqual([{ ...updated, pending: false }]);
    });

    it('should keep a task deleted by HTTP out of a stale snapshot', async () => {
      loadTasks(task);
      startLoad();
      api.remove.mockReturnValue(of(undefined));
      await firstValueFrom(store.remove(task.id, task.version));
      finishLoad(task, other);

      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it('should replay HTTP and WebSocket changes in order during a reconnect', async () => {
      loadTasks();
      api.findAll.mockReturnValueOnce(response);
      connected$.next();
      api.create.mockReturnValue(of(task));
      await firstValueFrom(store.create({ title: task.title }));
      events$.next({ event: TaskEvent.CREATED, data: task });
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      expect(store.tasks()).toEqual([{ ...updated, pending: false }]);

      events$.next({ event: TaskEvent.DELETED, data: { id: task.id } });
      expect(store.tasks()).toEqual([]);
      finishLoad(task, other);

      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it('should keep a newer snapshot version when replaying an older update', () => {
      const latest = { ...updated, version: 3, title: 'Recheck shelf labels' };
      startLoad();
      events$.next({ event: TaskEvent.UPDATED, data: updated });
      finishLoad(latest);

      expect(store.tasks()).toEqual([{ ...latest, pending: false }]);
    });

    it('should discard changes from a cancelled GET before the next snapshot', () => {
      startLoad();
      events$.next({ event: TaskEvent.CREATED, data: task });
      loadTasks(other);
      finishLoad(task);

      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it('should preserve live changes on failure without replaying them on retry', () => {
      loadTasks();
      startLoad();
      events$.next({ event: TaskEvent.CREATED, data: task });
      response.error(new Error('Offline'));
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);

      loadTasks(other);
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });
  });

  describe('create', () => {
    const request = { title: task.title };
    const existing = { ...task, id: 105 };

    it('should not restore a task deleted while offline when a late POST arrives after reconnect', async () => {
      loadTasks();
      const post = new Subject<Task>();
      api.create.mockReturnValueOnce(post);
      const result = firstValueFrom(store.create({ title: task.title }));

      // Another user deleted the task before we reconnected.
      api.findAll.mockReturnValue(of([]));
      connected$.next();
      post.next(task);

      expect(await result).toEqual(task);
      expect(store.tasks()).toEqual([]);
      expect(api.findAll).toHaveBeenCalledTimes(3);
    });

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

  describe('remove', () => {
    it('should wait for confirmation before removing only the matching task', async () => {
      const other = { ...task, id: 107 };
      loadTasks(task, other);
      const response = new Subject<void>();
      api.remove.mockReturnValue(response);

      const result = firstValueFrom(store.remove(task.id, task.version));
      expect(api.remove).toHaveBeenCalledExactlyOnceWith(task.id, task.version);
      expect(store.tasks().map((item) => item.id)).toEqual([task.id, other.id]);

      response.next();
      await result;
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });
  });

  describe.each(['update', 'remove'] as const)('%s failures', (operation) => {
    const other = { ...task, id: 107 };
    const latest = { ...task, title: 'Updated elsewhere', version: 2 };
    const conflict: TaskVersionConflict = {
      statusCode: 409,
      error: 'Conflict',
      message: 'This task has been modified by another user.',
      code: 'TASK_VERSION_CONFLICT',
      currentTask: latest,
    };

    async function expectFailure(status: number, body?: unknown) {
      const error = new HttpErrorResponse({ status, error: body });
      api[operation].mockReturnValue(throwError(() => error));
      const result =
        operation === 'remove'
          ? firstValueFrom(store.remove(task.id, task.version))
          : firstValueFrom(
              store.update(task.id, {
                version: task.version,
                title: 'My draft',
              }),
            );
      await expect(result).rejects.toBe(error);
    }

    it('should remove only the missing task on 404', async () => {
      loadTasks(task, other);
      await expectFailure(404);
      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it('should ignore a late WebSocket update after a 404', async () => {
      loadTasks(task, other);
      await expectFailure(404);

      events$.next({ event: TaskEvent.UPDATED, data: latest });

      expect(store.tasks()).toEqual([{ ...other, pending: false }]);
    });

    it('should apply the conflicting version without reloading the list', async () => {
      loadTasks(task, other);
      await expectFailure(409, conflict);
      expect(store.tasks()).toEqual([
        { ...latest, pending: false },
        { ...other, pending: false },
      ]);
      expect(api.findAll).toHaveBeenCalledTimes(1);
    });

    it('should ignore a conflict older than the stored version', async () => {
      const newer = { ...task, version: 3 };
      loadTasks(newer);
      await expectFailure(409, conflict);
      expect(store.tasks()).toEqual([{ ...newer, pending: false }]);
    });

    it.each([
      {
        reason: 'malformed conflict',
        status: 409,
        body: { currentTask: latest },
      },
      {
        reason: 'conflict for another task',
        status: 409,
        body: { ...conflict, currentTask: { ...latest, id: other.id } },
      },
      { reason: 'server failure', status: 500, body: undefined },
    ])('should preserve tasks on $reason', async ({ status, body }) => {
      loadTasks(task, other);
      await expectFailure(status, body);
      expect(store.tasks()).toEqual([
        { ...task, pending: false },
        { ...other, pending: false },
      ]);
    });
  });

  describe('moveTask', () => {
    const status = TaskStatus.DONE;
    const saved = { ...task, status, version: 2 };

    it('should show the move immediately and store the saved version on completion', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValue(response);

      store.moveTask(task, status);
      expect(api.update).toHaveBeenCalledExactlyOnceWith(task.id, {
        status,
        version: task.version,
      });
      expect(store.tasks()).toEqual([{ ...task, status, pending: true }]);

      response.next(saved);
      response.complete();
      expect(store.tasks()).toEqual([{ ...saved, pending: false }]);
      expect(store.error()).toBeNull();
    });

    it('should cancel pending moves when the store is destroyed', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValue(response);

      store.moveTask(task, status);
      expect(response.observed).toBe(true);
      TestBed.resetTestingModule();

      expect(response.observed).toBe(false);
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });

    it('should notify, roll back and allow a retry after failure', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValueOnce(response).mockReturnValueOnce(of(saved));

      store.moveTask(task, status);
      response.error(new HttpErrorResponse({ status: 500 }));
      expect(notifications.error).toHaveBeenCalledOnce();
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
      expect(store.error()).toBeNull();

      store.moveTask(task, status);
      expect(api.update).toHaveBeenCalledTimes(2);
      expect(store.tasks()).toEqual([{ ...saved, pending: false }]);
    });

    it('should ignore a move to the current status', () => {
      loadTasks(task);
      store.moveTask(task, task.status);
      expect(api.update).not.toHaveBeenCalled();
      expect(store.tasks()).toEqual([{ ...task, pending: false }]);
    });

    it('should ignore another move while the same task is pending', () => {
      loadTasks(task);
      const response = new Subject<Task>();
      api.update.mockReturnValue(response);

      store.moveTask(task, status);
      store.moveTask(task, TaskStatus.IN_PROGRESS);

      expect(api.update).toHaveBeenCalledOnce();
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
      expect(store.tasks()).toEqual([
        { ...task, status, pending: true },
        { ...other, status: TaskStatus.IN_PROGRESS, pending: true },
      ]);

      second.error(new Error('Network error'));
      expect(notifications.error).toHaveBeenCalledOnce();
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
