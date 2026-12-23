import { TaskStatus } from '@task-manager/contracts';
import { makeTask } from '../testing/make-task';
import { filterTasks } from './filter-tasks';

describe('filterTasks', () => {
  const todo = makeTask({ id: 106 });
  const done = makeTask({
    id: 107,
    title: 'Restock shelves',
    description: 'Review inventory',
    status: TaskStatus.DONE,
  });
  const tasks = [todo, done];

  it('keeps the original list when both filters are empty', () => {
    expect(filterTasks(tasks, '   ', null)).toBe(tasks);
  });

  it.each([
    ['  LABELS ', todo],
    ['inventory', done],
    ['T-106', todo],
  ] as const)(
    'matches "%s" against title, description or ID',
    (query, expected) => {
      expect(filterTasks(tasks, query, null)).toEqual([expected]);
    },
  );

  it('filters by status alone', () => {
    expect(filterTasks(tasks, '', TaskStatus.DONE)).toEqual([done]);
  });

  it('requires both filters to match the same task', () => {
    expect(filterTasks(tasks, 'review', TaskStatus.TODO)).toEqual([todo]);
    expect(filterTasks(tasks, 'labels', TaskStatus.DONE)).toEqual([]);
  });
});
