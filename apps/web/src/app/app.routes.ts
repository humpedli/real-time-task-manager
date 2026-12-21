import type { Routes } from '@angular/router';

export const appRoutes: Routes = [
  { path: '', redirectTo: 'tasks', pathMatch: 'full' },
  {
    path: 'tasks',
    title: 'Task Manager',
    loadComponent: () =>
      import('./features/tasks/tasks-page.component').then(
        (m) => m.TasksPageComponent,
      ),
  },
  { path: '**', redirectTo: 'tasks' },
];
