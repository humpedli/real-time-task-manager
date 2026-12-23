import { expect, test as base, type APIRequestContext } from '@playwright/test';
import type { CreateTaskRequest, Task } from '@task-manager/contracts';

export { expect };

export const test = base.extend<{ emptyBoard: void }>({
  baseURL: process.env['TASKS_E2E_URL'],
  emptyBoard: [
    async ({ request, baseURL }, use) => {
      if (!baseURL || baseURL !== process.env['TASKS_E2E_URL']) {
        throw new Error('The Compose test environment is missing.');
      }
      const response = await request.get('/api/tasks');
      expect(response.status()).toBe(200);
      const tasks: Task[] = await response.json();
      for (const task of tasks) {
        await deleteTask(request, task);
      }
      await use();
    },
    { auto: true },
  ],
});

export async function createTask(
  request: APIRequestContext,
  data: CreateTaskRequest,
): Promise<Task> {
  const response = await request.post('/api/tasks', { data });
  expect(response.status()).toBe(201);
  return response.json();
}

export async function renameTask(
  request: APIRequestContext,
  task: Task,
  title: string,
): Promise<Task> {
  const response = await request.patch(`/api/tasks/${task.id}`, {
    data: { title, version: task.version },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

export async function deleteTask(request: APIRequestContext, task: Task) {
  const response = await request.delete(
    `/api/tasks/${task.id}?version=${task.version}`,
  );
  expect(response.status()).toBe(204);
}
