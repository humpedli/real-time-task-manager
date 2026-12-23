import { Routes } from '@angular/router';
import { TasksStore } from './data-access/tasks.store';

export const tasksRoutes: Routes = [
  {
    path: '',
    providers: [TasksStore],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/tasks-page/tasks-page.component').then(
            (m) => m.TasksPageComponent,
          ),
      },
      {
        path: ':id',
        loadComponent: () =>
          import('./pages/task-detail-page/task-detail-page.component').then(
            (m) => m.TaskDetailPageComponent,
          ),
      },
    ],
  },
];
