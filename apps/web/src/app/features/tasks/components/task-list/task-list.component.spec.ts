import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TaskStatus } from '@task-manager/contracts';
import { Select } from 'primeng/select';
import { vi } from 'vitest';
import { TASK_STATUS_OPTIONS } from '../../config/task-status.config';
import type { TaskViewModel } from '../../models/task-view.model';
import { TaskListComponent } from './task-list.component';
import { makeTask } from '../../testing/make-task';

describe('TaskListComponent', () => {
  let fixture: ComponentFixture<TaskListComponent>;
  let element: HTMLElement;

  const task: TaskViewModel = {
    ...makeTask({
      version: 3,
      updatedAt: '2026-12-19T11:00:00.000Z',
    }),
    pending: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(TaskListComponent);
    element = fixture.nativeElement;
  });

  async function setTasks(tasks: readonly TaskViewModel[]) {
    fixture.componentRef.setInput('tasks', tasks);
    await fixture.whenStable();
  }

  it('should replace the empty message with task details when data arrives', async () => {
    await setTasks([]);
    expect(element.textContent).toContain('No tasks');

    await setTasks([task]);
    expect(element.textContent).not.toContain('No tasks');
    const row = element.querySelector('tbody tr');
    expect(row?.textContent).toContain('T-106');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/tasks/106');
    expect(row?.textContent).toContain(task.title);
    expect(row?.textContent).toContain(task.description);
    expect(row?.querySelector('time')?.dateTime).toBe(task.updatedAt);
  });

  it.each(TASK_STATUS_OPTIONS)(
    'should display the configured label for $status',
    async ({ status, label }) => {
      await setTasks([{ ...task, status }]);
      expect(
        element.querySelector('[data-testid="task-status"]')?.textContent,
      ).toContain(label);
    },
  );

  it('should sort IDs numerically without reordering the input', async () => {
    const tasks = Object.freeze([{ ...task, id: 9 }, task]);
    await setTasks(tasks);
    const ids = () =>
      Array.from(element.querySelectorAll('[data-testid="task-id"]'), (cell) =>
        cell.textContent.trim(),
      );
    expect(ids()).toEqual(['T-106', 'T-9']);
    element.querySelector<HTMLElement>('[data-testid="sort-by-id"]')?.click();
    await fixture.whenStable();
    expect(ids()).toEqual(['T-9', 'T-106']);
    expect(tasks.map((item) => item.id)).toEqual([9, 106]);
  });

  it('should emit the new status with the original task version', async () => {
    await setTasks([task]);
    const moved = vi.fn();
    fixture.componentInstance.statusChangeRequested.subscribe(moved);
    fixture.debugElement
      .query(By.directive(Select))
      .triggerEventHandler('ngModelChange', TaskStatus.DONE);
    expect(moved).toHaveBeenCalledExactlyOnceWith({
      task: expect.objectContaining(task),
      status: TaskStatus.DONE,
    });
    expect(task.status).toBe(TaskStatus.TODO);
  });
});
