import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Observable, tap } from 'rxjs';
import type {
  CreateTaskRequest,
  Task,
  TaskStatus,
  UpdateTaskRequest,
} from '@task-manager/contracts';
import { TasksApiService } from './tasks-api.service';
import type { TaskViewModel } from '../models/task-view.model';

@Service({ autoProvided: false })
export class TasksStore {
  private readonly api = inject(TasksApiService);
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
    return this.api
      .update(id, request)
      .pipe(tap((task) => this.applyTask(task)));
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
        error: () => this._error.set('Failed to move task.'),
      });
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
}
