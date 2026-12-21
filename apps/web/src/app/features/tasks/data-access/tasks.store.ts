import { DestroyRef, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type { Task } from '@task-manager/contracts';
import { TasksApiService } from './tasks-api.service';

@Service({ autoProvided: false })
export class TasksStore {
  private readonly api = inject(TasksApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _tasks = signal<readonly Task[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly tasks = this._tasks.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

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
}
