import { test, expect } from '@playwright/test';

test('should redirect to the tasks page', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page).toHaveTitle('Task Manager');
  await expect(
    page.getByRole('heading', { name: 'Task Manager' }),
  ).toBeVisible();
});
