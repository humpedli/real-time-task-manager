import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TaskViewModel } from '../../models/task-view.model';
import { Task } from '@task-manager/contracts';
import { TaskActionsComponent } from '../task-actions/task-actions.component';
import { TASK_DATE_FORMAT } from '../../config/task-date.config';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-task-card',
  imports: [DatePipe, TaskActionsComponent, RouterLink],
  templateUrl: './task-card.component.html',
  styleUrl: './task-card.component.scss',
})
export class TaskCardComponent {
  readonly task = input.required<TaskViewModel>();

  readonly editRequested = output<Task>();
  readonly deleteRequested = output<Task>();

  protected readonly dateFormat = TASK_DATE_FORMAT;
}
