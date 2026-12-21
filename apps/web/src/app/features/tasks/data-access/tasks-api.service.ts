import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  CreateTaskRequest,
  Task,
  UpdateTaskRequest,
} from '@task-manager/contracts';

@Service()
export class TasksApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/tasks';

  findAll(): Observable<Task[]> {
    return this.http.get<Task[]>(this.apiUrl);
  }

  create(request: CreateTaskRequest): Observable<Task> {
    return this.http.post<Task>(this.apiUrl, request);
  }

  update(id: number, request: UpdateTaskRequest): Observable<Task> {
    return this.http.patch<Task>(`${this.apiUrl}/${id}`, request);
  }

  remove(id: number, version: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, {
      params: { version },
    });
  }
}
