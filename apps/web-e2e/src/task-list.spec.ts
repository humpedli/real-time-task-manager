import { createTask, expect, test } from './fixtures';

test('should sort tasks by ID, title, update time and workflow status', async ({
  page,
  request,
}) => {
  const task = await createTask(request, { title: 'Review shelf labels' });
  const audit = await createTask(request, { title: 'Audit', status: 'DONE' });
  const stock = await createTask(request, {
    title: 'Check stock',
    status: 'IN_PROGRESS',
  });
  await page.goto('/tasks');
  await page.getByText('List', { exact: true }).click();

  const ids = page.locator('tbody tr td:first-child');
  await expect(ids).toHaveText([
    'T-' + stock.id,
    'T-' + audit.id,
    'T-' + task.id,
  ]);
  await page.getByRole('columnheader', { name: 'Task' }).click();
  await expect(ids).toHaveText([
    'T-' + audit.id,
    'T-' + stock.id,
    'T-' + task.id,
  ]);
  await page.getByRole('columnheader', { name: 'Updated' }).click();
  await expect(ids).toHaveText([
    'T-' + task.id,
    'T-' + audit.id,
    'T-' + stock.id,
  ]);
  const header = page.getByRole('columnheader', { name: 'Status' });
  await header.click();
  await expect(ids).toHaveText([
    'T-' + task.id,
    'T-' + stock.id,
    'T-' + audit.id,
  ]);
  await header.click();
  await expect(ids).toHaveText([
    'T-' + audit.id,
    'T-' + stock.id,
    'T-' + task.id,
  ]);
});

test('should keep a status change pending across views until the server responds', async ({
  page,
  request: api,
}) => {
  const task = await createTask(api, { title: 'Review shelf labels' });
  let finishSave!: () => void;
  const saving = new Promise<void>((resolve) => {
    finishSave = resolve;
  });
  await page.route(`**/api/tasks/${task.id}`, async (route) => {
    await saving;
    await route.continue();
  });
  await page.goto('/tasks');
  const list = page.getByText('List', { exact: true });
  await list.click();
  await list.click();
  const status = page.getByRole('combobox', {
    name: 'Status of task T-' + task.id,
  });
  await status.click();
  const request = page.waitForRequest((req) => req.method() === 'PATCH');
  await page.getByRole('option', { name: 'Done' }).click();
  expect((await request).postDataJSON()).toEqual({
    status: 'DONE',
    version: task.version,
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
  request,
}) => {
  const task = await createTask(request, { title: 'Review shelf labels' });
  const print = await createTask(request, {
    title: 'Print shelf labels',
    status: 'DONE',
  });
  const stock = await createTask(request, {
    title: 'Check stock',
    status: 'DONE',
  });
  await page.goto('/tasks');

  const toolbar = page.locator('app-task-toolbar');
  const search = toolbar.getByRole('searchbox', { name: 'Search tasks' });
  const filter = toolbar.getByRole('combobox', { name: 'Filter by status' });
  const list = toolbar.getByText('List', { exact: true });
  const ids = page.locator('tbody tr td:first-child');

  await search.fill('shelf');
  await expect(page.getByRole('article')).toHaveCount(2);
  await list.click();
  await expect(ids).toHaveText(['T-' + print.id, 'T-' + task.id]);
  await filter.click();
  await page.getByRole('option', { name: 'Done', exact: true }).click();
  await expect(ids).toHaveText(['T-' + print.id]);

  await toolbar.getByText('Board', { exact: true }).click();
  await expect(filter).toBeHidden();
  await expect(search).toHaveValue('shelf');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByText(task.title)).toBeVisible();

  await list.click();
  await expect(filter).toHaveText('Done');
  await expect(ids).toHaveText(['T-' + print.id]);
  await toolbar.locator('[data-pc-section="clearicon"]').click();
  await expect(ids).toHaveText(['T-' + print.id, 'T-' + task.id]);
  await search.clear();
  await expect(ids).toHaveText([
    'T-' + stock.id,
    'T-' + print.id,
    'T-' + task.id,
  ]);
});
