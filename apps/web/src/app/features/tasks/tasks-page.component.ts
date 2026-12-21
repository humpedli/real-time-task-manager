import { Component, inject, OnInit } from '@angular/core';
import { TasksStore } from './data-access/tasks.store';

@Component({
  selector: 'app-tasks-page',
  imports: [],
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
