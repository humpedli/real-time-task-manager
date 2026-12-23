import { RouterLink } from '@angular/router';
import { TaskStatusSelectComponent } from '../../components/task-status-select/task-status-select.component';
import { Component, computed, input, output } from '@angular/core';
import { TableModule } from 'primeng/table';
import { TASK_STATUS_CONFIG } from '../../config/task-status.config';
import type { TaskViewModel } from '../../models/task-view.model';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import type { Task } from '@task-manager/contracts';
import { TaskActionsComponent } from '../task-actions/task-actions.component';
import type { TaskStatusChange } from '../../models/task-status-change.type';
import { TASK_DATE_FORMAT } from '../../config/task-date.config';

@Component({
  selector: 'app-task-list',
  imports: [
    RouterLink,
    TaskStatusSelectComponent,
    TableModule,
    DatePipe,
    TaskActionsComponent,
    NgTemplateOutlet,
  ],
  templateUrl: './task-list.component.html',
  styleUrl: './task-list.component.scss',
})
export class TaskListComponent {
  readonly tasks = input.required<readonly TaskViewModel[]>();

  readonly statusChangeRequested = output<TaskStatusChange>();

  readonly editRequested = output<Task>();
  readonly deleteRequested = output<Task>();

  protected readonly dateFormat = TASK_DATE_FORMAT;

  protected readonly rows = computed(() =>
    this.tasks().map((task) => ({
      ...task,
      statusOrder: TASK_STATUS_CONFIG[task.status].order,
    })),
  );
}
