import { Component, inject, OnInit, signal } from '@angular/core';
import { TasksStore } from './data-access/tasks.store';
import { TaskBoardComponent } from './components/task-board/task-board.component';
import { TaskListComponent } from './components/task-list/task-list.component';
import { SelectButton } from 'primeng/selectbutton';
import { FormsModule } from '@angular/forms';

type TaskView = 'board' | 'list';

@Component({
  selector: 'app-tasks-page',
  imports: [TaskBoardComponent, TaskListComponent, SelectButton, FormsModule],
  providers: [TasksStore],
  templateUrl: './tasks-page.component.html',
  styleUrl: './tasks-page.component.scss',
})
export class TasksPageComponent implements OnInit {
  protected readonly store = inject(TasksStore);

  protected readonly view = signal<TaskView>('board');

  protected readonly viewOptions = [
    { label: 'Board', value: 'board', icon: 'pi pi-th-large' },
    { label: 'List', value: 'list', icon: 'pi pi-list' },
  ] satisfies { label: string; value: TaskView; icon: string }[];

  ngOnInit(): void {
    this.store.load();
  }
}
