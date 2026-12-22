import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { defer, EMPTY, finalize, Observable, tap } from 'rxjs';
import {
  CreateTaskRequest,
  Task,
  TaskEvent,
  TaskStatus,
  TaskVersionConflictSchema,
  UpdateTaskRequest,
} from '@task-manager/contracts';
import { TasksApiService } from './tasks-api.service';
import type { TaskViewModel } from '../models/task-view.model';
import { HttpErrorResponse } from '@angular/common/http';
import { TasksWebsocketService } from './tasks-websocket.service';
import { TaskWebsocketEvent } from '../models/task-websocket-event.type';

@Service({ autoProvided: false })
export class TasksStore {
  private readonly api = inject(TasksApiService);
  private readonly websocket = inject(TasksWebsocketService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();

  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  private readonly _tasks = signal<readonly Task[]>([]);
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
  }

  load(): void {
    this._loading.set(true);
    this._error.set(null);

    this.api
      .findAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this._loading.set(false)),
      )
      .subscribe({
        next: (tasks) => this._tasks.set(tasks),
        error: () => this._error.set('Failed to load tasks.'),
      });
  }

  create(request: CreateTaskRequest): Observable<Task> {
    return this.api.create(request).pipe(tap((task) => this.applyTask(task)));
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

  moveTask(task: Task, status: TaskStatus): Observable<Task> {
    return defer(() => {
      if (task.status === status || this._pendingStatuses().has(task.id)) {
        return EMPTY;
      }

      this._pendingStatuses.update((current) =>
        new Map(current).set(task.id, status),
      );

      return this.update(task.id, { status, version: task.version }).pipe(
        finalize(() => this.clearPendingStatus(task.id)),
      );
    });
  }

  private applyEvent(message: TaskWebsocketEvent): void {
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
    this._tasks.update((tasks) => {
      const existing = tasks.find((task) => task.id === input.id);

      if (!existing) {
        return [input, ...tasks];
      }

      if (existing.version >= input.version) {
        return tasks;
      }

      return tasks.map((task) => (task.id === input.id ? input : task));
    });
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

    if (error.status === 404) {
      this.removeTask(id);
      return;
    }

    if (error.status === 409) {
      const conflict = TaskVersionConflictSchema.safeParse(error.error);

      if (conflict.success && conflict.data.currentTask.id === id) {
        this.applyTask(conflict.data.currentTask);
      }
    }
  }

  private removeTask(id: number): void {
    this._tasks.update((tasks) => tasks.filter((task) => task.id !== id));
  }
}
