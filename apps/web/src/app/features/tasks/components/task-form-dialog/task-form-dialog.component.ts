import { Component, inject, model, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import {
  CreateTaskRequest,
  CreateTaskSchema,
  TaskConstraints,
  TaskStatus,
} from '@task-manager/contracts';
import {
  form,
  FormField,
  FormRoot,
  validateStandardSchema,
} from '@angular/forms/signals';
import { TASK_STATUS_OPTIONS } from '../../config/task-status.config';
import { InputText } from 'primeng/inputtext';
import { Textarea } from 'primeng/textarea';
import { Select } from 'primeng/select';
import { TasksStore } from '../../data-access/tasks.store';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-task-form-dialog',
  imports: [
    ButtonDirective,
    Dialog,
    InputText,
    FormField,
    Textarea,
    Select,
    FormRoot,
  ],
  templateUrl: './task-form-dialog.component.html',
  styleUrl: './task-form-dialog.component.scss',
})
export class TaskFormDialogComponent {
  readonly visible = model.required<boolean>();

  protected readonly statusOptions = TASK_STATUS_OPTIONS;
  protected readonly constraints = TaskConstraints;
  protected readonly initialTask: Required<CreateTaskRequest> = {
    title: '',
    description: '',
    status: TaskStatus.TODO,
  };
  protected readonly taskModel = signal(this.initialTask);
  protected readonly invalidSubmitAttempted = signal(false);
  protected readonly taskForm = form(
    this.taskModel,
    (path) => {
      validateStandardSchema(path, CreateTaskSchema);
    },
    {
      submission: {
        action: () => this.save(),
        onInvalid: () => this.invalidSubmitAttempted.set(true),
      },
    },
  );
  protected readonly saveError = signal<string | null>(null);
  private readonly store = inject(TasksStore);

  protected resetForm(): void {
    this.invalidSubmitAttempted.set(false);
    this.taskForm().reset(this.initialTask);
    this.saveError.set(null);
  }

  private async save(): Promise<void> {
    this.saveError.set(null);

    const request = CreateTaskSchema.parse(this.taskModel());

    try {
      await firstValueFrom(this.store.create(request));

      this.visible.set(false);
    } catch {
      this.saveError.set('Failed to create task. Please try again.');
    }
  }
}
