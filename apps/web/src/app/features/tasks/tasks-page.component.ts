import { Component, inject, OnInit } from '@angular/core';
import { TasksStore } from './data-access/tasks.store';
import { TaskBoardComponent } from './components/task-board/task-board.component';

@Component({
  selector: 'app-tasks-page',
  imports: [TaskBoardComponent],
  providers: [TasksStore],
  templateUrl: './tasks-page.component.html',
  styleUrl: './tasks-page.component.scss',
})
export class TasksPageComponent implements OnInit {
  protected readonly store = inject(TasksStore);

  ngOnInit(): void {
    this.store.load();
  }
}
