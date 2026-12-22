import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tasks', (route) => route.fulfill({ json: [] }));
  await page.goto('/tasks');
  await page.getByRole('button', { name: 'New task' }).click();
});

const dismiss = {
  Cancel: (page: Page) =>
    page.getByRole('button', { name: 'Cancel', exact: true }).click(),
  Close: (page: Page) =>
    page.getByRole('button', { name: 'Close', exact: true }).click(),
  Escape: (page: Page) => page.keyboard.press('Escape'),
};

for (const [action, closeDialog] of Object.entries(dismiss)) {
  test(`should dismiss with ${action} without flashing a title error`, async ({
    page,
  }) => {
    const dialog = page.getByRole('dialog');
    const title = dialog.getByLabel('Title');
    await title.focus();
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        if (
          document.querySelector('#title-error')?.textContent?.trim() ||
          document.querySelector('#task-title.p-invalid')
        ) {
          observer.disconnect();
          document.body.dataset['titleErrorShown'] = 'true';
        }
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });
    });
    await closeDialog(page);
    await expect(dialog).toBeHidden();
    expect(
      await page.locator('body').getAttribute('data-title-error-shown'),
    ).toBeNull();
  });
}

test('should validate on submit, create a task and reset when reopened', async ({
  page,
}) => {
  const title = page.getByLabel('Title');
  const create = page.getByRole('button', { name: 'Create task' });
  await create.click();
  await expect(page.getByText('Title is required.')).toBeVisible();

  await page.route('**/api/tasks', (route) =>
    route.fulfill({
      status: 201,
      json: {
        ...route.request().postDataJSON(),
        id: 106,
        version: 1,
        createdAt: '2026-12-19T10:00:00.000Z',
        updatedAt: '2026-12-19T10:00:00.000Z',
      },
    }),
  );
  await title.fill('  Review shelf labels  ');
  await page.getByLabel('Description').fill('Check prices');
  await page.getByRole('dialog').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Done', exact: true }).click();
  const post = page.waitForRequest(
    (request) =>
      request.method() === 'POST' && request.url().endsWith('/api/tasks'),
  );
  await create.click();
  expect((await post).postDataJSON()).toEqual({
    title: 'Review shelf labels',
    description: 'Check prices',
    status: 'DONE',
  });
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Done' }) })
      .getByText('Review shelf labels'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'New task' }).click();
  await expect(title).toHaveValue('');
  await expect(page.getByLabel('Description')).toHaveValue('');
  await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText(
    'To do',
  );
  await expect(page.getByText('Title is required.')).toBeHidden();
});
