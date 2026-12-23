import type { TaskViewModel } from '../models/task-view.model';
import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { defer, finalize, Observable, Subscription, tap } from 'rxjs';
import {
  CreateTaskRequest,
  Task,
  TaskEvent,
  TaskStatus,
  TaskVersionConflictSchema,
  UpdateTaskRequest,
} from '@task-manager/contracts';
import { NotificationService } from '../../../core/notifications/notification.service';
import { upsertTask } from '../utils/upsert-task';
import { getTaskError } from '../utils/get-task-error';
import { TasksApiService } from './tasks-api.service';
import { HttpErrorResponse } from '@angular/common/http';
import { TasksWebSocketService } from './tasks-websocket.service';
import { TaskWebSocketEvent } from '../models/task-websocket-event.type';

@Service({ autoProvided: false })
export class TasksStore {
  private readonly notifications = inject(NotificationService);
  private readonly api = inject(TasksApiService);
  private readonly websocket = inject(TasksWebSocketService);
  private readonly destroyRef = inject(DestroyRef);

  private loadSubscription?: Subscription;
  private loadVersion = 0;
  private taskId?: number;
  private hasLoadedList = false;

  // Prevent late responses and events from restoring deleted tasks.
  private readonly deletedTaskIds = new Set<number>();

  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();

  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  private readonly _syncFailed = signal(false);
  readonly syncFailed = this._syncFailed.asReadonly();

  private readonly _tasks = signal<readonly Task[]>([]);

  // Show moves immediately without overwriting the last saved status.
  private readonly _pendingStatuses = signal<ReadonlyMap<number, TaskStatus>>(
    new Map(),
  );
  readonly tasks = computed<readonly TaskViewModel[]>(() => {
    const pending = this._pendingStatuses();

    return this._tasks().map((task) => ({
      ...task,
      status: pending.get(task.id) ?? task.status,
      pending: pending.has(task.id),
    }));
  });

  constructor() {
    this.websocket.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.applyEvent(message));

    // The page loads immediately, even if the socket is offline. Reload on
    // the first connection too, in case we missed changes since that request.
    this.websocket.connected$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reload());
  }

  private get syncFullList(): boolean {
    // Before the first request, an absent task ID doesn't yet mean a list was requested.
    return (
      this.hasLoadedList ||
      (this.taskId === undefined && this.loadSubscription !== undefined)
    );
  }

  private reload(): void {
    if (this.syncFullList) {
      this.load();
    } else if (this.taskId !== undefined) {
      this.loadOne(this.taskId);
    }
  }

  loadOne(id: number): void {
    this.taskId = id;
    this.loadSubscription?.unsubscribe();
    this._error.set(null);

    if (!Number.isSafeInteger(id) || id < 1 || this.deletedTaskIds.has(id)) {
      return;
    }

    this._loading.set(true);
    this.loadSubscription = this.api
      .findOne(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this._loading.set(false)),
      )
      .subscribe({
        next: (task) => this.applyTask(task),
        error: (error) => {
          if (getTaskError(error) === 'not-found') {
            this.removeTask(id);
          } else {
            this._error.set('Failed to load task');
          }
        },
      });
  }

  load(): void {
    this.taskId = undefined;
    this.loadVersion++;
    this.loadSubscription?.unsubscribe();

    this._loading.set(!this.hasLoadedList);
    this._error.set(null);
    this._syncFailed.set(false);

    // Only treat a missing task as deleted if we knew about it before the request.
    const initialIds = new Set(this._tasks().map((task) => task.id));

    this.loadSubscription = this.api
      .findAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this._loading.set(false)),
      )
      .subscribe({
        next: (tasks) => {
          this.mergeLoadedTasks(tasks, initialIds);
          this.hasLoadedList = true;
        },
        error: () => {
          if (this.hasLoadedList) {
            this._syncFailed.set(true);
            return;
          }

          this._error.set('Failed to load tasks.');
        },
      });
  }

  create(request: CreateTaskRequest): Observable<Task> {
    return defer(() => {
      const loadVersionAtStart = this.loadVersion;

      return this.api.create(request).pipe(
        tap((task) => {
          // A late POST response could bring back a deleted task.
          // Reload if another load started while the POST was pending.
          if (loadVersionAtStart !== this.loadVersion) {
            this.load();
            return;
          }

          this.applyTask(task);
        }),
      );
    });
  }

  update(id: number, request: UpdateTaskRequest): Observable<Task> {
    return this.api.update(id, request).pipe(
      tap({
        next: (task) => this.applyTask(task),
        error: (error) => this.handleMutationError(id, error),
      }),
    );
  }

  remove(id: number, version: number): Observable<void> {
    return this.api.remove(id, version).pipe(
      tap({
        next: () => this.removeTask(id),
        error: (error) => this.handleMutationError(id, error),
      }),
    );
  }

  moveTask(task: Task, status: TaskStatus): void {
    if (task.status === status || this._pendingStatuses().has(task.id)) {
      return;
    }

    this._pendingStatuses.update((current) =>
      new Map(current).set(task.id, status),
    );

    this.update(task.id, { status, version: task.version })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.clearPendingStatus(task.id)),
      )
      .subscribe({
        error: (error: unknown) => this.handleMoveError(task.id, error),
      });
  }

  private handleMoveError(taskId: number, error: unknown): void {
    switch (getTaskError(error)) {
      case 'not-found':
        this.notifications.info(
          'Task deleted',
          `T-${taskId} has already been deleted.`,
        );
        return;
      case 'conflict':
        this.notifications.warn(
          'Task modified',
          `T-${taskId} was modified by another user. Review the latest changes.`,
        );
        return;
      default:
        this.notifications.error(
          'Status update failed',
          `Could not update T-${taskId}. Please try again.`,
        );
    }
  }

  private applyEvent(message: TaskWebSocketEvent): void {
    if (!this.syncFullList && message.data.id !== this.taskId) {
      return;
    }

    switch (message.event) {
      case TaskEvent.CREATED:
      case TaskEvent.UPDATED:
        this.applyTask(message.data);
        break;

      case TaskEvent.DELETED:
        this.removeTask(message.data.id);
        break;
    }
  }

  private applyTask(input: Task): void {
    if (this.deletedTaskIds.has(input.id)) {
      return;
    }

    this._tasks.update((tasks) => upsertTask(tasks, input));
  }

  private clearPendingStatus(id: number): void {
    this._pendingStatuses.update((current) => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });
  }

  private handleMutationError(id: number, error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      return;
    }

    const reason = getTaskError(error);
    if (reason === 'not-found') {
      this.removeTask(id);
      return;
    }

    if (reason === 'conflict') {
      const conflict = TaskVersionConflictSchema.safeParse(error.error);

      if (conflict.success && conflict.data.currentTask.id === id) {
        this.applyTask(conflict.data.currentTask);
      }
    }
  }

  private removeTask(id: number): void {
    this.deletedTaskIds.add(id);

    this._tasks.update((tasks) => tasks.filter((task) => task.id !== id));
  }

  private mergeLoadedTasks(
    loaded: readonly Task[],
    initialIds: ReadonlySet<number>,
  ): void {
    const byId = new Map(loaded.map((task) => [task.id, task]));
    const newTasks: Task[] = [];

    for (const current of this._tasks()) {
      const saved = byId.get(current.id);
      if (saved) {
        if (current.version > saved.version) byId.set(current.id, current);
      } else if (initialIds.has(current.id)) {
        this.deletedTaskIds.add(current.id);
      } else {
        newTasks.push(current);
      }
    }

    this._tasks.set(
      [...newTasks, ...byId.values()].filter(
        (task) => !this.deletedTaskIds.has(task.id),
      ),
    );
  }
}
