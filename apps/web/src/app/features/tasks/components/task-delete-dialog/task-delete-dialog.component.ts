import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Task } from '@task-manager/contracts';
import { TasksStore } from '../../data-access/tasks.store';
import { Message } from 'primeng/message';
import { Dialog } from 'primeng/dialog';
import { ButtonDirective } from 'primeng/button';

type DeleteState = 'idle' | 'deleting' | 'not-found' | 'conflict' | 'error';

@Component({
  selector: 'app-task-delete-dialog',
  imports: [Message, Dialog, ButtonDirective],
  templateUrl: './task-delete-dialog.component.html',
  styleUrl: './task-delete-dialog.component.scss',
})
export class TaskDeleteDialogComponent {
  readonly task = input.required<Task>();
  readonly closed = output<void>();

  protected readonly visible = signal(true);
  protected readonly state = signal<DeleteState>('idle');

  protected readonly canDelete = computed(() => {
    const state = this.state();

    return state === 'idle' || state === 'error';
  });

  private readonly store = inject(TasksStore);

  protected async remove(): Promise<void> {
    if (!this.canDelete()) {
      return;
    }

    this.state.set('deleting');

    const { id, version } = this.task();

    try {
      await firstValueFrom(this.store.remove(id, version));

      this.visible.set(false);
    } catch (error) {
      this.state.set(this.getErrorState(error));
    }
  }

  private getErrorState(error: unknown): DeleteState {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 404:
          return 'not-found';
        case 409:
          return 'conflict';
      }
    }

    return 'error';
  }
}
