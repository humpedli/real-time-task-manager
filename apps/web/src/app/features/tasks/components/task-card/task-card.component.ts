import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TaskViewModel } from '../../models/task-view.model';

@Component({
  selector: 'app-task-card',
  imports: [DatePipe],
  templateUrl: './task-card.component.html',
  styleUrl: './task-card.component.scss',
})
export class TaskCardComponent {
  readonly task = input.required<TaskViewModel>();
}
