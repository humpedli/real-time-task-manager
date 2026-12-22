import {
  Component,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import {
  CreateTaskRequest,
  CreateTaskSchema,
  Task,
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
export class TaskFormDialogComponent implements OnInit {
  readonly task = input<Task | null>(null);
  readonly closed = output<void>();

  readonly visible = signal(true);

  protected readonly statusOptions = TASK_STATUS_OPTIONS;
  protected readonly constraints = TaskConstraints;
  protected readonly taskModel = signal<Required<CreateTaskRequest>>({
    title: '',
    description: '',
    status: TaskStatus.TODO,
  });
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

  ngOnInit(): void {
    const task = this.task();

    if (task) {
      const { title, description, status } = task;

      this.taskForm().reset({
        title,
        description,
        status,
      });
    }
  }

  private async save(): Promise<void> {
    this.saveError.set(null);

    const task = this.task();
    const request = CreateTaskSchema.parse(this.taskModel());

    try {
      const save$ = task
        ? this.store.update(task.id, {
            ...request,
            version: task.version,
          })
        : this.store.create(request);

      await firstValueFrom(save$);

      this.visible.set(false);
    } catch {
      this.saveError.set('Failed to save task. Please try again.');
    }
  }
}
