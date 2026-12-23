import { TaskStatusSelectComponent } from '../../components/task-status-select/task-status-select.component';
import { TaskDialogsComponent } from '../../components/task-dialogs/task-dialogs.component';
import {
  Component,
  computed,
  inject,
  input,
  numberAttribute,
  OnChanges,
  signal,
} from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { RouterLink } from '@angular/router';
import { TaskActionsComponent } from '../../components/task-actions/task-actions.component';
import { DatePipe } from '@angular/common';
import { TaskDialog } from '../../models/task-dialog.type';
import { TasksStore } from '../../data-access/tasks.store';

@Component({
  selector: 'app-tasks-detail-page',
  imports: [
    TaskStatusSelectComponent,
    TaskDialogsComponent,
    ButtonDirective,
    RouterLink,
    TaskActionsComponent,
    DatePipe,
  ],
  templateUrl: './task-detail-page.component.html',
  styleUrl: './task-detail-page.component.scss',
})
export class TaskDetailPageComponent implements OnChanges {
  protected readonly store = inject(TasksStore);
  readonly id = input.required<number, string>({ transform: numberAttribute });
  protected readonly task = computed(() =>
    this.store.tasks().find((task) => task.id === this.id()),
  );
  protected readonly taskDialog = signal<TaskDialog | null>(null);

  ngOnChanges(): void {
    this.taskDialog.set(null);
    this.store.loadOne(this.id());
  }
}
