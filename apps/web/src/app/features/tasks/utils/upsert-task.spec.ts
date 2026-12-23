import { makeTask } from '../testing/make-task';
import { upsertTask } from './upsert-task';

describe('upsertTask', () => {
  const current = makeTask({ version: 2 });
  const other = makeTask({ id: 107 });
  const tasks = Object.freeze([other, current]);

  it('prepends a new task', () => {
    const incoming = makeTask({ id: 108 });
    expect(upsertTask(tasks, incoming)).toEqual([incoming, other, current]);
  });

  it('replaces only the matching task without changing its position', () => {
    const updated = makeTask({ version: 3, title: 'New title' });
    expect(upsertTask(tasks, updated)).toEqual([other, updated]);
  });

  it.each([1, 2])('ignores version %i when version 2 is stored', (version) => {
    const stale = makeTask({ version, title: 'Old title' });
    expect(upsertTask(tasks, stale)).toBe(tasks);
  });
});
