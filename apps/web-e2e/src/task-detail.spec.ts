import { createTask, deleteTask, expect, renameTask, test } from './fixtures';

test('a shared task link opens directly and stays in sync', async ({
  page,
  request,
}) => {
  const task = await createTask(request, {
    title: 'Review shelf labels',
    description: 'First line\nSecond line',
  });
  await page.goto('/tasks');
  await page.getByRole('link', { name: `T-${task.id}`, exact: true }).click();
  await expect(page).toHaveURL(`/tasks/${task.id}`);
  await page.reload();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: task.title })).toBeVisible();
  await expect(page.locator('time')).toHaveCount(2);
  await expect(page.getByText('First line')).toHaveCSS(
    'white-space',
    'pre-wrap',
  );

  const updated = await renameTask(request, task, 'Verify prices');
  await expect(
    page.getByRole('heading', { name: updated.title }),
  ).toBeVisible();
  await deleteTask(request, updated);
  await expect(page.getByText('Task not found')).toBeVisible();
});
