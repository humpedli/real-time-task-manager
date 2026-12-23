import { Component, computed, input, output } from '@angular/core';
import { TASK_STATUS_OPTIONS } from '../../config/task-status.config';
import { TaskCardComponent } from '../task-card/task-card.component';
import { TaskViewModel } from '../../models/task-view.model';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import { Task, TaskStatus } from '@task-manager/contracts';
import type { TaskStatusChange } from '../../models/task-status-change.type';

@Component({
  selector: 'app-task-board',
  imports: [TaskCardComponent, CdkDrag, CdkDropList, CdkDropListGroup],
  templateUrl: './task-board.component.html',
  styleUrl: './task-board.component.scss',
})
export class TaskBoardComponent {
  readonly tasks = input.required<readonly TaskViewModel[]>();

  readonly statusChangeRequested = output<TaskStatusChange>();

  readonly editRequested = output<Task>();
  readonly deleteRequested = output<Task>();

  protected readonly columns = computed(() => {
    const tasks = this.tasks();

    return TASK_STATUS_OPTIONS.map((column) => ({
      ...column,
      tasks: tasks.filter((task) => task.status === column.status),
    }));
  });

  protected onDrop(
    event: CdkDragDrop<TaskStatus, TaskStatus, TaskViewModel>,
  ): void {
    if (
      !event.isPointerOverContainer ||
      event.previousContainer === event.container
    ) {
      return;
    }

    this.statusChangeRequested.emit({
      task: event.item.data,
      status: event.container.data,
    });
  }
}
