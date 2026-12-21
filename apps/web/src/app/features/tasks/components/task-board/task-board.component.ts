import { Component, computed, input } from '@angular/core';
import type { Task } from '@task-manager/contracts';
import { TASK_STATUS_OPTIONS } from '../../config/task-status.config';
import { TaskCardComponent } from '../task-card/task-card.component';

@Component({
  selector: 'app-task-board',
  imports: [TaskCardComponent],
  templateUrl: './task-board.component.html',
  styleUrl: './task-board.component.scss',
})
export class TaskBoardComponent {
  readonly tasks = input.required<readonly Task[]>();

  protected readonly columns = computed(() => {
    const tasks = this.tasks();

    return TASK_STATUS_OPTIONS.map((column) => ({
      ...column,
      tasks: tasks.filter((task) => task.status === column.status),
    }));
  });
}
