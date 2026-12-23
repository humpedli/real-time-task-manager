import type { Page } from '@playwright/test';
import type { Task } from '@task-manager/contracts';
import { createTask, expect, renameTask, test } from './fixtures';

async function setup(page: Page, request: Page['request']) {
  const task = await createTask(request, { title: 'Review shelf labels' });
  const other = await createTask(request, { title: 'Check stock' });
  await page.goto('/tasks');
  return { task, other };
}

async function openDeleteDialog(page: Page, task: Task) {
  await page
    .getByRole('button', { name: 'Actions for task T-' + task.id })
    .click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete task' });
  await expect(dialog).toContainText(task.title);
  return dialog;
}

test('should delete only the confirmed board task from both views', async ({
  page,
  request: api,
}) => {
  const { task, other } = await setup(page, api);
  const dialog = await openDeleteDialog(page, task);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await openDeleteDialog(page, task);
  const request = page.waitForRequest('**/api/tasks/**');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  const deletion = await request;
  expect(deletion.method()).toBe('DELETE');
  expect(deletion.url()).toBe(
    new URL(`/api/tasks/${task.id}?version=${task.version}`, page.url()).href,
  );
  await expect(dialog).toBeHidden();
  await expect(page.getByText(task.title)).toHaveCount(0);
  await expect(page.getByText('Check stock')).toBeVisible();
  await page.getByText('List', { exact: true }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-' + other.id }),
  ).toBeVisible();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-' + task.id }),
  ).toHaveCount(0);
});

test('should show the latest task after a list delete conflict and require fresh confirmation', async ({
  page,
  request: api,
}) => {
  const { task } = await setup(page, api);
  await page.getByText('List', { exact: true }).click();
  const dialog = await openDeleteDialog(page, task);
  const updated = await renameTask(api, task, 'Updated elsewhere');
  const conflict = page.waitForResponse(
    (response) => response.request().method() === 'DELETE',
  );
  await dialog.getByRole('button', { name: 'Delete' }).click();
  expect((await conflict).status()).toBe(409);
  await expect(dialog.getByRole('alert')).toContainText(
    'modified by another user',
  );
  await expect(dialog.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await dialog.getByText('Close', { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-' + task.id }),
  ).toContainText('Updated elsewhere');
  await openDeleteDialog(page, updated);
  const request = page.waitForRequest('**/api/tasks/**');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  expect((await request).url()).toBe(
    new URL(`/api/tasks/${updated.id}?version=${updated.version}`, page.url())
      .href,
  );
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Updated elsewhere')).toHaveCount(0);
});
