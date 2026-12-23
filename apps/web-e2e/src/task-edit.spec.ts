import type { Page } from '@playwright/test';
import { createTask, deleteTask, expect, renameTask, test } from './fixtures';

async function setup(page: Page, request: Page['request']) {
  const task = await createTask(request, {
    title: 'Review shelf labels',
    description: 'Check the prices',
    status: 'IN_PROGRESS',
  });
  await createTask(request, { title: 'Check stock' });
  await page.goto('/tasks');
  return task;
}

test('should edit a board task and show the saved data in both views', async ({
  page,
  request,
}) => {
  const task = await setup(page, request);
  await page
    .getByRole('button', { name: 'Actions for task T-' + task.id })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  const save = dialog.getByRole('button', { name: 'Save changes' });
  await expect(save).toBeDisabled();
  await expect(dialog.getByLabel('Title')).toHaveValue(task.title);
  await expect(dialog.getByLabel('Description')).toHaveValue(task.description);
  await expect(dialog.getByRole('combobox')).toHaveText('In progress');

  await dialog.getByLabel('Title').fill('  Verify prices  ');
  await dialog.getByLabel('Description').clear();
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Done', exact: true }).click();
  const patch = page.waitForRequest(
    (req) =>
      req.method() === 'PATCH' && req.url().endsWith('/api/tasks/' + task.id),
  );
  await save.click();
  expect((await patch).postDataJSON()).toEqual({
    title: 'Verify prices',
    description: '',
    status: 'DONE',
    version: task.version,
  });
  await expect(dialog).toBeHidden();
  const done = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Done' }) });
  await expect(done.getByText('Verify prices')).toBeVisible();
  await page.getByText('List', { exact: true }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-' + task.id }),
  ).toContainText('Verify prices');
});

test('should preserve the draft on 409 and reopen the latest version for editing', async ({
  page,
  request,
}) => {
  const task = await setup(page, request);
  await page.getByText('List', { exact: true }).click();
  await page
    .getByRole('button', { name: 'Actions for task T-' + task.id })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByLabel('Title');
  await title.fill('My draft');
  const updated = await renameTask(request, task, 'Updated elsewhere');
  const conflict = page.waitForResponse(
    (response) => response.request().method() === 'PATCH',
  );
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  expect((await conflict).status()).toBe(409);
  await expect(dialog.getByRole('alert')).toContainText(
    'modified by another user',
  );
  await expect(
    dialog.getByRole('button', { name: 'Save changes' }),
  ).toHaveCount(0);
  await expect(title).toHaveValue('My draft');
  await dialog.getByText('Close', { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Updated elsewhere')).toBeVisible();
  await page
    .getByRole('button', { name: 'Actions for task T-' + task.id })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(title).toHaveValue('Updated elsewhere');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await title.fill('Reviewed');
  const patch = page.waitForRequest(
    (req) =>
      req.method() === 'PATCH' && req.url().endsWith('/api/tasks/' + task.id),
  );
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  expect((await patch).postDataJSON()).toMatchObject({
    title: 'Reviewed',
    version: updated.version,
  });
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Reviewed', { exact: true })).toBeVisible();
});

test('should keep the draft on 404 and remove the missing task from the board', async ({
  page,
  request,
}) => {
  const task = await setup(page, request);
  const actions = page.getByRole('button', {
    name: 'Actions for task T-' + task.id,
  });
  await actions.click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByLabel('Title');
  await title.fill('My draft');
  await deleteTask(request, task);
  const missing = page.waitForResponse(
    (response) => response.request().method() === 'PATCH',
  );
  const save = dialog.getByRole('button', { name: 'Save changes' });
  await save.click();
  expect((await missing).status()).toBe(404);
  await expect(dialog.getByRole('alert')).toContainText(
    'deleted by another user',
  );
  await expect(title).toHaveValue('My draft');
  await expect(save).toHaveCount(0);
  await dialog.getByText('Close', { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(actions).toHaveCount(0);
  await expect(page.getByText('Check stock')).toBeVisible();

  await page.getByRole('button', { name: 'New task' }).click();
  await expect(title).toHaveValue('');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expect(dialog.getByRole('combobox')).toHaveText('To do');
});
