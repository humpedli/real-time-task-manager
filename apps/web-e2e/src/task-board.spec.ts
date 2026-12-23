import { createTask, expect, test } from './fixtures';

test('should update empty states when dragging the last card out, back and across', async ({
  page,
  request,
}) => {
  const task = await createTask(request, { title: 'Review shelf labels' });
  await page.goto('/tasks');

  const column = (name: string) =>
    page.locator('section').filter({
      has: page.getByRole('heading', { name, exact: true }),
    });
  const todo = column('To do');
  const sourceEmpty = todo.getByText('No tasks');
  const done = column('Done');
  const inProgress = column('In progress');
  const empty = done.getByText('No tasks');
  await expect(sourceEmpty).toBeHidden();
  await expect(empty).toBeVisible();

  await page.getByText(task.title).hover();
  await page.mouse.down();
  await todo.getByRole('heading').first().hover();
  await done.getByRole('heading').first().hover();
  await expect(done.getByText(task.title)).toBeVisible();
  await expect(empty).toBeHidden();
  await expect(sourceEmpty).toBeVisible();
  await expect(inProgress.getByText('No tasks')).toBeVisible();

  await inProgress.getByText('No tasks').hover();
  await expect(empty).toBeVisible();
  await expect(inProgress.getByText('No tasks')).toBeHidden();

  await sourceEmpty.hover();
  await expect(sourceEmpty).toBeHidden();
  await expect(inProgress.getByText('No tasks')).toBeVisible();

  await done.getByRole('heading').first().hover();
  await expect(sourceEmpty).toBeVisible();
  const patch = page.waitForRequest((request) => request.method() === 'PATCH');
  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PATCH',
  );
  await page.mouse.up();
  expect((await saved).status()).toBe(200);
  expect((await patch).postDataJSON()).toEqual({
    status: 'DONE',
    version: task.version,
  });
  await expect(done.getByText(task.title)).toBeVisible();
  await expect(empty).toBeHidden();
  await expect(sourceEmpty).toBeVisible();
});
