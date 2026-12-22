import { expect, it } from 'vitest';
import { migrations } from './migrations';

it('registers every migration exactly once', () => {
  const files = import.meta.glob<Record<string, unknown>>(
    ['./migrations/*.ts', '!./migrations/index.ts'],
    { eager: true },
  );

  const discovered = Object.values(files).flatMap((file) =>
    Object.values(file),
  );

  expect(migrations).toEqual(expect.arrayContaining(discovered));
  expect(migrations).toHaveLength(discovered.length);
});
