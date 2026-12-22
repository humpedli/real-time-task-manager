import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TaskViewModel } from '../../models/task-view.model';
import { Task } from '@task-manager/contracts';
import { TaskActionsComponent } from '../task-actions/task-actions.component';

@Component({
  selector: 'app-task-card',
  imports: [DatePipe, TaskActionsComponent],
  templateUrl: './task-card.component.html',
  styleUrl: './task-card.component.scss',
})
export class TaskCardComponent {
  readonly task = input.required<TaskViewModel>();

  readonly edit = output<Task>();
  readonly remove = output<Task>();
}
