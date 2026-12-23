import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, type Observable } from 'rxjs';
import {
  type CreateTaskRequest,
  type Task,
  TaskSchema,
  type UpdateTaskRequest,
} from '@task-manager/contracts';

@Service()
export class TasksApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/tasks';

  findAll(): Observable<Task[]> {
    return this.http
      .get<unknown>(this.apiUrl)
      .pipe(map((body) => TaskSchema.array().parse(body)));
  }

  findOne(id: number): Observable<Task> {
    return this.http
      .get<unknown>(`${this.apiUrl}/${id}`)
      .pipe(map((body) => TaskSchema.parse(body)));
  }

  create(request: CreateTaskRequest): Observable<Task> {
    return this.http
      .post<unknown>(this.apiUrl, request)
      .pipe(map((body) => TaskSchema.parse(body)));
  }

  update(id: number, request: UpdateTaskRequest): Observable<Task> {
    return this.http
      .patch<unknown>(`${this.apiUrl}/${id}`, request)
      .pipe(map((body) => TaskSchema.parse(body)));
  }

  remove(id: number, version: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, {
      params: { version },
    });
  }
}
