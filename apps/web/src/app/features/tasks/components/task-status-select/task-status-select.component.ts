import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { TASK_STATUS_OPTIONS } from '../../config/task-status.config';
import type { TaskViewModel } from '../../models/task-view.model';
import type { TaskStatusChange } from '../../models/task-status-change.type';

@Component({
  selector: 'app-task-status-select',
  imports: [FormsModule, Select],
  templateUrl: './task-status-select.component.html',
})
export class TaskStatusSelectComponent {
  readonly item = input.required<TaskViewModel>();
  readonly statusChangeRequested = output<TaskStatusChange>();
  protected readonly statusOptions = TASK_STATUS_OPTIONS;
}
