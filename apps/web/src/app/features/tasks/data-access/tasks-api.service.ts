import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, type Observable } from 'rxjs';
import {
  type CreateTaskRequest,
  type Task,
  TaskSchema,
  type UpdateTaskRequest,
} from '@task-manager/contracts';

const REQUEST_OPTIONS = { timeout: 15_000 } as const;

@Service()
export class TasksApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/tasks';

  findAll(): Observable<Task[]> {
    return this.http
      .get<unknown>(this.apiUrl, REQUEST_OPTIONS)
      .pipe(map((body) => TaskSchema.array().parse(body)));
  }

  findOne(id: number): Observable<Task> {
    return this.http
      .get<unknown>(`${this.apiUrl}/${id}`)
      .pipe(map((body) => TaskSchema.parse(body)));
  }

  create(request: CreateTaskRequest): Observable<Task> {
    return this.http
      .post<unknown>(this.apiUrl, request, REQUEST_OPTIONS)
      .pipe(map((body) => TaskSchema.parse(body)));
  }

  update(id: number, request: UpdateTaskRequest): Observable<Task> {
    return this.http
      .patch<unknown>(`${this.apiUrl}/${id}`, request, REQUEST_OPTIONS)
      .pipe(map((body) => TaskSchema.parse(body)));
  }

  remove(id: number, version: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, {
      ...REQUEST_OPTIONS,
      params: { version },
    });
  }
}
