import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  type CreateTaskRequest,
  type Task,
  TaskStatus,
  type UpdateTaskRequest,
} from '@task-manager/contracts';
import { TasksApiService } from './tasks-api.service';

describe('TasksApiService', () => {
  let service: TasksApiService;
  let http: HttpTestingController;

  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: 'Check shelf labels for accuracy.',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(TasksApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  const invalid = { ...task, version: 0 };
  it.each([
    {
      method: 'GET',
      send: () => firstValueFrom(service.findAll()),
      body: [task, invalid],
    },
    {
      method: 'POST',
      send: () => firstValueFrom(service.create({ title: task.title })),
      body: invalid,
    },
    {
      method: 'PATCH',
      send: () =>
        firstValueFrom(
          service.update(task.id, { version: task.version, title: task.title }),
        ),
      body: invalid,
    },
  ])('rejects invalid $method responses', async ({ method, send, body }) => {
    const result = send();
    http.expectOne((req) => req.method === method).flush(body);
    await expect(result).rejects.toMatchObject({ name: 'ZodError' });
  });

  it('should fetch all tasks', async () => {
    const result = firstValueFrom(service.findAll());

    const request = http.expectOne({
      method: 'GET',
      url: '/api/tasks',
    });

    request.flush([task]);

    expect(await result).toEqual([task]);
  });

  it('should create a task', async () => {
    const body: CreateTaskRequest = {
      title: task.title,
      description: task.description,
    };

    const result = firstValueFrom(service.create(body));

    const request = http.expectOne({
      method: 'POST',
      url: '/api/tasks',
    });

    expect(request.request.body).toEqual(body);

    request.flush(task, {
      status: 201,
      statusText: 'Created',
    });

    expect(await result).toEqual(task);
  });

  it('should update a task with its version', async () => {
    const body: UpdateTaskRequest = {
      status: TaskStatus.IN_PROGRESS,
      version: 1,
    };

    const updatedTask: Task = {
      ...task,
      status: TaskStatus.IN_PROGRESS,
      version: 2,
    };

    const result = firstValueFrom(service.update(task.id, body));

    const request = http.expectOne({
      method: 'PATCH',
      url: '/api/tasks/106',
    });

    expect(request.request.body).toEqual(body);

    request.flush(updatedTask);

    expect(await result).toEqual(updatedTask);
  });

  it('should delete a task with its version as a query parameter', async () => {
    const result = firstValueFrom(service.remove(106, 3));

    const request = http.expectOne({
      method: 'DELETE',
      url: '/api/tasks/106?version=3',
    });

    expect(request.request.body).toBeNull();

    request.flush(null, {
      status: 204,
      statusText: 'No Content',
    });

    await result;
  });
});
