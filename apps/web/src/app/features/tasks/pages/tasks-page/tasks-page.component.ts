import { TaskDialogsComponent } from '../../components/task-dialogs/task-dialogs.component';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { TasksStore } from '../../data-access/tasks.store';
import { TaskBoardComponent } from '../../components/task-board/task-board.component';
import { TaskListComponent } from '../../components/task-list/task-list.component';
import { TaskViewMode } from '../../models/task-view-mode.type';
import { TaskToolbarComponent } from '../../components/task-toolbar/task-toolbar.component';
import { filterTasks } from '../../utils/filter-tasks';
import type { TaskStatus } from '@task-manager/contracts';
import { ButtonDirective } from 'primeng/button';
import { TaskDialog } from '../../models/task-dialog.type';

@Component({
  selector: 'app-tasks-page',
  imports: [
    TaskDialogsComponent,
    TaskBoardComponent,
    TaskListComponent,
    TaskToolbarComponent,
    ButtonDirective,
  ],
  templateUrl: './tasks-page.component.html',
  styleUrl: './tasks-page.component.scss',
})
export class TasksPageComponent implements OnInit {
  protected readonly store = inject(TasksStore);
  protected readonly view = signal<TaskViewMode>('board');
  protected readonly search = signal('');
  protected readonly status = signal<TaskStatus | null>(null);
  protected readonly filteredTasks = computed(() =>
    filterTasks(
      this.store.tasks(),
      this.search(),
      this.view() === 'list' ? this.status() : null,
    ),
  );
  protected readonly taskDialog = signal<TaskDialog | null>(null);

  ngOnInit(): void {
    this.store.load();
  }
}
