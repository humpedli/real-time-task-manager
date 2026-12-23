import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';

const test = base.extend<{ peer: Page }>({
  peer: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({ baseURL });
    try {
      await use(await context.newPage());
    } finally {
      await context.close();
    }
  },
});

test.beforeEach(async ({ page, peer }) => {
  await Promise.all(
    [page, peer].map(async (client) => {
      await client.goto('/tasks');
      await expect(client.getByText('Live', { exact: true })).toBeVisible();
      await expect(
        client.getByRole('heading', { name: 'To do' }),
      ).toBeVisible();
    }),
  );
  await peer.getByText('List', { exact: true }).click();
  await expect(peer.getByRole('table')).toBeVisible();
});

async function createTask(page: Page, title: string) {
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByRole('button', { name: 'Create task' }).click();
  await expect(dialog).toBeHidden();
}

async function openEditDialog(page: Page, title: string) {
  const item = page.locator('article, tbody tr').filter({ hasText: title });
  await item.getByRole('button', { name: /Actions for task/ }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  return page.getByRole('dialog', { name: 'Edit task' });
}

test('syncs creation, edits, status and deletion between board and list without reloading', async ({
  page,
  peer,
}) => {
  const title = `Stock check ${randomUUID()}`;
  const revised = `Updated ${title}`;
  const unexpectedRequests: string[] = [];
  for (const client of [page, peer]) {
    client.on('request', (request) => {
      if (
        request.isNavigationRequest() ||
        (request.method() === 'GET' && request.url().endsWith('/api/tasks'))
      ) {
        unexpectedRequests.push(request.url());
      }
    });
  }

  await createTask(page, title);
  const row = peer.getByRole('row').filter({ hasText: title });
  await expect(row).toBeVisible();

  const edit = await openEditDialog(page, title);
  await edit.getByLabel('Title').fill(revised);
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();
  await expect(row.getByText(revised, { exact: true })).toBeVisible();

  await row.getByRole('combobox').click();
  await peer.getByRole('option', { name: 'Done', exact: true }).click();
  const done = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Done' }) });
  await expect(done.getByText(revised)).toBeVisible();

  await row.getByRole('button', { name: /Actions for task/ }).click();
  await peer.getByRole('menuitem', { name: 'Delete' }).click();
  await peer
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(row).toHaveCount(0);
  await expect(page.getByText(revised)).toHaveCount(0);
  expect(unexpectedRequests).toEqual([]);
});

test('preserves the second draft on conflict and shows the winning edit when reopened', async ({
  page,
  peer,
}) => {
  const title = `Delivery ${randomUUID()}`;
  const saved = `Confirmed ${title}`;
  const draft = `Draft ${title}`;
  await createTask(page, title);
  await expect(peer.getByText(title, { exact: true })).toBeVisible();

  const first = await openEditDialog(page, title);
  const second = await openEditDialog(peer, title);
  await first.getByLabel('Title').fill(saved);
  await second.getByLabel('Title').fill(draft);
  await first.getByRole('button', { name: 'Save changes' }).click();
  await expect(first).toBeHidden();

  const conflict = peer.waitForResponse(
    (response) => response.request().method() === 'PATCH',
  );
  await second.getByRole('button', { name: 'Save changes' }).click();
  expect((await conflict).status()).toBe(409);
  await expect(second.getByRole('alert')).toContainText(
    'modified by another user',
  );
  await expect(second.getByLabel('Title')).toHaveValue(draft);
  await second.getByText('Close', { exact: true }).click();
  await expect(second).toBeHidden();
  await expect(peer.getByText(saved, { exact: true })).toBeVisible();
  const reopened = await openEditDialog(peer, saved);
  await expect(reopened.getByLabel('Title')).toHaveValue(saved);
});
