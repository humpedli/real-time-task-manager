import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Task } from '@task-manager/contracts';

@Service()
export class TasksApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/tasks';

  findAll(): Observable<Task[]> {
    return this.http.get<Task[]>(this.apiUrl);
  }
}
