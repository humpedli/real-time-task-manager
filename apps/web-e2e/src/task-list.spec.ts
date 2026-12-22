import { expect, test } from '@playwright/test';

const task = {
  id: 106,
  title: 'Review shelf labels',
  description: '',
  status: 'TODO',
  version: 3,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
};

test('should sort tasks by ID, title, update time and workflow status', async ({
  page,
}) => {
  const tasks = [
    task,
    {
      ...task,
      id: 107,
      title: 'Audit',
      status: 'DONE',
      updatedAt: '2026-12-19T13:00:00.000Z',
    },
    {
      ...task,
      id: 108,
      title: 'Check stock',
      status: 'IN_PROGRESS',
      updatedAt: '2026-12-19T09:00:00.000Z',
    },
  ];
  await page.route('**/api/tasks', (route) => route.fulfill({ json: tasks }));
  await page.goto('/tasks');
  await page.getByText('List', { exact: true }).click();

  const ids = page.locator('tbody tr td:first-child');
  await expect(ids).toHaveText(['T-108', 'T-107', 'T-106']);
  await page.getByRole('columnheader', { name: 'Task' }).click();
  await expect(ids).toHaveText(['T-107', 'T-108', 'T-106']);
  await page.getByRole('columnheader', { name: 'Updated' }).click();
  await expect(ids).toHaveText(['T-108', 'T-106', 'T-107']);
  const header = page.getByRole('columnheader', { name: 'Status' });
  await header.click();
  await expect(ids).toHaveText(['T-106', 'T-108', 'T-107']);
  await header.click();
  await expect(ids).toHaveText(['T-107', 'T-108', 'T-106']);
});

test('should keep a status change pending across views until the server responds', async ({
  page,
}) => {
  await page.route('**/api/tasks', (route) => route.fulfill({ json: [task] }));
  let finishSave!: () => void;
  const saving = new Promise<void>((resolve) => {
    finishSave = resolve;
  });
  await page.route('**/api/tasks/106', async (route) => {
    await saving;
    await route.fulfill({ json: { ...task, status: 'DONE', version: 4 } });
  });
  await page.goto('/tasks');
  const list = page.getByText('List', { exact: true });
  await list.click();
  await list.click();
  const status = page.getByRole('combobox', { name: 'Status of task T-106' });
  await status.click();
  const request = page.waitForRequest((req) => req.method() === 'PATCH');
  await page.getByRole('option', { name: 'Done' }).click();
  expect((await request).postDataJSON()).toEqual({
    status: 'DONE',
    version: 3,
  });
  await expect(status).toBeDisabled();

  await page.getByText('Board', { exact: true }).click();
  const done = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Done' }) });
  await expect(done.getByText(task.title)).toBeVisible();
  await expect(done.getByText('Saving…')).toBeVisible();
  await list.click();
  await expect(status).toBeDisabled();
  finishSave();
  await expect(status).toBeEnabled();
  await expect(status).toHaveText('Done');
});

test('should share search across views and remember the list-only status filter', async ({
  page,
}) => {
  const tasks = [
    task,
    { ...task, id: 107, title: 'Print shelf labels', status: 'DONE' },
    { ...task, id: 108, title: 'Check stock', status: 'DONE' },
  ];
  await page.route('**/api/tasks', (route) => route.fulfill({ json: tasks }));
  await page.goto('/tasks');

  const toolbar = page.locator('app-task-toolbar');
  const search = toolbar.getByRole('searchbox', { name: 'Search tasks' });
  const filter = toolbar.getByRole('combobox', { name: 'Filter by status' });
  const list = toolbar.getByText('List', { exact: true });
  const ids = page.locator('tbody tr td:first-child');

  await search.fill('shelf');
  await expect(page.getByRole('article')).toHaveCount(2);
  await list.click();
  await expect(ids).toHaveText(['T-107', 'T-106']);
  await filter.click();
  await page.getByRole('option', { name: 'Done', exact: true }).click();
  await expect(ids).toHaveText(['T-107']);

  await toolbar.getByText('Board', { exact: true }).click();
  await expect(filter).toBeHidden();
  await expect(search).toHaveValue('shelf');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByText(task.title)).toBeVisible();

  await list.click();
  await expect(filter).toHaveText('Done');
  await expect(ids).toHaveText(['T-107']);
  await toolbar.locator('[data-pc-section="clearicon"]').click();
  await expect(ids).toHaveText(['T-107', 'T-106']);
  await search.clear();
  await expect(ids).toHaveText(['T-108', 'T-107', 'T-106']);
});
