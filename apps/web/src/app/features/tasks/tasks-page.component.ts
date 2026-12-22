import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { TasksStore } from './data-access/tasks.store';
import { TaskBoardComponent } from './components/task-board/task-board.component';
import { TaskListComponent } from './components/task-list/task-list.component';
import { FormsModule } from '@angular/forms';
import { TaskView } from './models/task-view.type';
import { TaskToolbarComponent } from './components/task-toolbar/task-toolbar.component';
import { TaskStatus } from '@task-manager/contracts';

@Component({
  selector: 'app-tasks-page',
  imports: [
    TaskBoardComponent,
    TaskListComponent,
    FormsModule,
    TaskToolbarComponent,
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

  protected readonly viewOptions = [
    { label: 'Board', value: 'board', icon: 'pi pi-th-large' },
    { label: 'List', value: 'list', icon: 'pi pi-list' },
  ] satisfies { label: string; value: TaskView; icon: string }[];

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

  ngOnInit(): void {
    this.store.load();
  }
}
