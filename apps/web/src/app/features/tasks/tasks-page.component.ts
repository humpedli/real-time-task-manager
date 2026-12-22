import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { TasksStore } from './data-access/tasks.store';
import { TaskBoardComponent } from './components/task-board/task-board.component';
import { TaskListComponent } from './components/task-list/task-list.component';
import { TaskView } from './models/task-view.type';
import { TaskToolbarComponent } from './components/task-toolbar/task-toolbar.component';
import { Task, TaskStatus } from '@task-manager/contracts';
import { ButtonDirective } from 'primeng/button';
import { TaskFormDialogComponent } from './components/task-form-dialog/task-form-dialog.component';
import { TaskDialog } from './models/task-dialog.type';
import { TaskDeleteDialogComponent } from './components/task-delete-dialog/task-delete-dialog.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-tasks-page',
  imports: [
    TaskBoardComponent,
    TaskListComponent,
    TaskToolbarComponent,
    ButtonDirective,
    TaskFormDialogComponent,
    TaskDeleteDialogComponent,
  ],
  providers: [TasksStore],
  templateUrl: './tasks-page.component.html',
  styleUrl: './tasks-page.component.scss',
})
export class TasksPageComponent implements OnInit {
  protected readonly store = inject(TasksStore);
  protected readonly view = signal<TaskView>('board');
  protected readonly search = signal('');
  protected readonly status = signal<TaskStatus | null>(null);
  protected readonly filteredTasks = computed(() => {
    const tasks = this.store.tasks();
    const search = this.search().trim().toLowerCase();
    const status = this.view() === 'list' ? this.status() : null;

    if (!search && !status) {
      return tasks;
    }

    return tasks.filter((task) => {
      const matchesStatus = !status || task.status === status;

      const matchesSearch =
        !search ||
        task.title.toLowerCase().includes(search) ||
        task.description.toLowerCase().includes(search) ||
        `t-${task.id}`.includes(search);

      return matchesStatus && matchesSearch;
    });
  });
  protected readonly taskDialog = signal<TaskDialog | null>(null);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.store.load();
  }

  protected moveTask(task: Task, status: TaskStatus): void {
    this.store
      .moveTask(task, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
