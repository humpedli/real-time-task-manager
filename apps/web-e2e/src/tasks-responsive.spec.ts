import { createTask, expect, test } from './fixtures';

for (const [width, columns] of [
  [320, 3],
  [768, 4],
  [1024, 5],
]) {
  test(`list keeps task controls and empty results aligned at ${width}px`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const task = await createTask(request, {
      title: 'Inventory'.repeat(22),
      status: 'IN_PROGRESS',
    });
    await page.goto('/tasks');
    await page.getByText('List', { exact: true }).click();

    const table = page.getByRole('table');
    const title = table.getByText(task.title);
    await expect(title).toBeVisible();
    await expect(
      table
        .getByText('T-' + task.id, { exact: true })
        .filter({ visible: true }),
    ).toHaveCount(1);
    await expect(table.locator('time:visible')).toHaveCount(1);
    await expect(
      table.getByRole('combobox', { name: 'Status of task T-' + task.id }),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      table.getByRole('button', { name: 'Actions for task T-' + task.id }),
    ).toBeInViewport({ ratio: 1 });
    const clipped = await title.evaluate(
      (el) => el.scrollHeight > el.clientHeight,
    );
    expect(clipped).toBe(width === 320);
    const toolbar = page.locator('app-task-toolbar');
    expect(
      await toolbar.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const headers = table.getByRole('columnheader');
    await expect(headers).toHaveCount(columns);
    const positions = () =>
      headers.evaluateAll((cells) =>
        cells.map((cell) => cell.getBoundingClientRect().right),
      );
    const populated = await positions();
    await page.getByRole('searchbox').fill('no matching title');
    await expect(table.getByRole('cell', { name: 'No tasks' })).toBeInViewport({
      ratio: 1,
    });
    expect(await positions()).toEqual(populated);
  });
}
