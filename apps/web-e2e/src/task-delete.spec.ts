import { expect, test, type Page } from '@playwright/test';

const task = {
  id: 106,
  title: 'Review shelf labels',
  description: '',
  status: 'TODO',
  version: 7,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T11:00:00.000Z',
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tasks', (route) =>
    route.fulfill({ json: [task, { ...task, id: 107, title: 'Check stock' }] }),
  );
  await page.goto('/tasks');
});

async function openDeleteDialog(page: Page) {
  await page.getByRole('button', { name: 'Actions for task T-106' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete task' });
  await expect(dialog).toContainText(task.title);
  return dialog;
}

test('should delete only the confirmed board task from both views', async ({
  page,
}) => {
  await page.route('**/api/tasks/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  const dialog = await openDeleteDialog(page);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await openDeleteDialog(page);
  const request = page.waitForRequest('**/api/tasks/**');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  const deletion = await request;
  expect(deletion.method()).toBe('DELETE');
  expect(deletion.url()).toMatch(/\/api\/tasks\/106\?version=7$/);
  await expect(dialog).toBeHidden();
  await expect(page.getByText(task.title)).toHaveCount(0);
  await expect(page.getByText('Check stock')).toBeVisible();
  await page.getByText('List', { exact: true }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-107' }),
  ).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'T-106' })).toHaveCount(
    0,
  );
});

test('should show the latest task after a list delete conflict and require fresh confirmation', async ({
  page,
}) => {
  await page.route(
    '**/api/tasks/**',
    (route) =>
      route.fulfill({
        status: 409,
        json: {
          statusCode: 409,
          error: 'Conflict',
          message: 'This task has been modified by another user.',
          code: 'TASK_VERSION_CONFLICT',
          currentTask: { ...task, title: 'Updated elsewhere', version: 8 },
        },
      }),
    { times: 1 },
  );
  await page.getByText('List', { exact: true }).click();
  const dialog = await openDeleteDialog(page);
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    'modified by another user',
  );
  await expect(dialog.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await dialog.getByText('Close', { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-106' }),
  ).toContainText('Updated elsewhere');
  await page.route('**/api/tasks/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.getByRole('button', { name: 'Actions for task T-106' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(dialog).toContainText('Updated elsewhere');
  const request = page.waitForRequest('**/api/tasks/**');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  expect((await request).url()).toMatch(/\/api\/tasks\/106\?version=8$/);
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Updated elsewhere')).toHaveCount(0);
});
