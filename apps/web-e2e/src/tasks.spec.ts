import { expect, test } from '@playwright/test';

test('should redirect to the tasks page', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page).toHaveTitle('Task Manager');
});
