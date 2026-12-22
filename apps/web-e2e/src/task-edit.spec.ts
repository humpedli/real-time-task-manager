import { expect, test } from '@playwright/test';

const task = {
  id: 106,
  title: 'Review shelf labels',
  description: 'Check the prices',
  status: 'IN_PROGRESS',
  version: 7,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T11:00:00.000Z',
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tasks', (route) =>
    route.fulfill({
      json: [task, { ...task, id: 107, title: 'Check stock', status: 'TODO' }],
    }),
  );
  await page.goto('/tasks');
});

test('should edit a board task and show the saved data in both views', async ({
  page,
}) => {
  await page.route('**/api/tasks/106', (route) =>
    route.fulfill({
      json: {
        ...task,
        ...route.request().postDataJSON(),
        version: 8,
      },
    }),
  );
  await page.getByRole('button', { name: 'Actions for task T-106' }).click();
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
    (req) => req.method() === 'PATCH' && req.url().endsWith('/api/tasks/106'),
  );
  await save.click();
  expect((await patch).postDataJSON()).toEqual({
    title: 'Verify prices',
    description: '',
    status: 'DONE',
    version: 7,
  });
  await expect(dialog).toBeHidden();
  const done = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Done' }) });
  await expect(done.getByText('Verify prices')).toBeVisible();
  await page.getByText('List', { exact: true }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'T-106' }),
  ).toContainText('Verify prices');
});

test('should preserve the draft on 409 and reopen the latest version for editing', async ({
  page,
}) => {
  await page.route('**/api/tasks/106', (route) =>
    route.fulfill({
      status: 409,
      json: {
        statusCode: 409,
        error: 'Conflict',
        message: 'This task has been modified by another user.',
        code: 'TASK_VERSION_CONFLICT',
        currentTask: { ...task, version: 8, title: 'Updated elsewhere' },
      },
    }),
  );
  await page.getByText('List', { exact: true }).click();
  await page.getByRole('button', { name: 'Actions for task T-106' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByLabel('Title');
  await title.fill('My draft');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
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
  await page.getByRole('button', { name: 'Actions for task T-106' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(title).toHaveValue('Updated elsewhere');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await title.fill('Reviewed');
  await page.route('**/api/tasks/106', (route) =>
    route.fulfill({
      json: { ...task, title: 'Reviewed', version: 9 },
    }),
  );
  const patch = page.waitForRequest(
    (req) => req.method() === 'PATCH' && req.url().endsWith('/api/tasks/106'),
  );
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  expect((await patch).postDataJSON()).toMatchObject({
    title: 'Reviewed',
    version: 8,
  });
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Reviewed', { exact: true })).toBeVisible();
});

test('should keep the draft on 404 and remove the missing task from the board', async ({
  page,
}) => {
  await page.route('**/api/tasks/106', (route) =>
    route.fulfill({
      status: 404,
      json: {
        statusCode: 404,
        error: 'Not Found',
        message: 'Task with ID 106 not found.',
      },
    }),
  );
  const actions = page.getByRole('button', { name: 'Actions for task T-106' });
  await actions.click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByLabel('Title');
  await title.fill('My draft');
  const save = dialog.getByRole('button', { name: 'Save changes' });
  await save.click();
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
