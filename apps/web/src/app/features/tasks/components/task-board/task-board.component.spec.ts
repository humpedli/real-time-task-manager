import { provideRouter } from '@angular/router';
import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';
import { By } from '@angular/platform-browser';
import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskStatus } from '@task-manager/contracts';
import { TASK_STATUS_CONFIG } from '../../config/task-status.config';
import type { TaskViewModel } from '../../models/task-view.model';
import { TaskBoardComponent } from './task-board.component';
import { makeTask } from '../../testing/make-task';

describe('TaskBoardComponent', () => {
  let fixture: ComponentFixture<TaskBoardComponent>;
  let element: HTMLElement;

  const task: TaskViewModel = {
    ...makeTask({
      id: 1,
      updatedAt: '2026-12-19T11:00:00.000Z',
    }),
    pending: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([])],
      imports: [TaskBoardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskBoardComponent);
    element = fixture.nativeElement;
  });

  async function setTasks(tasks: readonly TaskViewModel[]): Promise<void> {
    fixture.componentRef.setInput('tasks', tasks);
    await fixture.whenStable();
  }

  function getColumn(status: TaskStatus): HTMLElement {
    const label = TASK_STATUS_CONFIG[status].label;

    const column = Array.from(element.querySelectorAll('section')).find(
      (section) => section.querySelector('h2')?.textContent?.trim() === label,
    );

    if (!column) {
      throw new Error(`Column not found for status: ${status}`);
    }

    return column;
  }

  it('should render a column for each task status', async () => {
    await setTasks([]);

    const statuses = Object.values(TaskStatus);

    expect(element.querySelectorAll('section')).toHaveLength(statuses.length);

    for (const status of statuses) {
      expect(getColumn(status)).toBeTruthy();
    }
  });

  it('should display an empty state for each empty column', async () => {
    await setTasks([]);

    for (const status of Object.values(TaskStatus)) {
      const column = getColumn(status);

      expect(
        column
          .querySelector('[data-testid="empty-column"]')
          ?.textContent?.trim(),
      ).toBe('No tasks');
      expect(
        column.querySelector('[data-testid="task-count"]')?.textContent?.trim(),
      ).toBe('0');
      expect(column.querySelectorAll('app-task-card')).toHaveLength(0);
    }
  });

  it.each(Object.values(TaskStatus))(
    'should display a task only in the %s column',
    async (status) => {
      await setTasks([{ ...task, status }]);

      expect(getColumn(status).textContent).toContain(task.title);
      expect(element.querySelectorAll('app-task-card')).toHaveLength(1);
    },
  );

  it('should display the correct task count', async () => {
    await setTasks([
      task,
      { ...task, id: 2 },
      { ...task, id: 3, status: TaskStatus.DONE },
    ]);

    const todo = getColumn(TaskStatus.TODO);
    const done = getColumn(TaskStatus.DONE);

    expect(
      todo.querySelector('[data-testid="task-count"]')?.textContent?.trim(),
    ).toBe('2');
    expect(
      done.querySelector('[data-testid="task-count"]')?.textContent?.trim(),
    ).toBe('1');
  });

  it('should move a task when its status changes', async () => {
    await setTasks([task]);

    expect(getColumn(TaskStatus.TODO).textContent).toContain(task.title);

    await setTasks([
      {
        ...task,
        status: TaskStatus.DONE,
        version: 2,
      },
    ]);

    expect(getColumn(TaskStatus.TODO).textContent).not.toContain(task.title);
    expect(getColumn(TaskStatus.DONE).textContent).toContain(task.title);
  });

  describe('drag and drop', () => {
    function drop(status: TaskStatus, isPointerOverContainer = true) {
      const column = (status: TaskStatus) => {
        const section = getColumn(status);
        return fixture.debugElement.query(
          (node) => node.nativeElement === section,
        );
      };
      const target = column(status);
      const card = fixture.debugElement.query(By.directive(CdkDrag));

      target.triggerEventHandler('cdkDropListDropped', {
        item: card.injector.get(CdkDrag),
        previousContainer: column(task.status).injector.get(CdkDropList),
        container: target.injector.get(CdkDropList),
        isPointerOverContainer,
      });
    }

    it('should emit the task and target status when dropped in another column', async () => {
      await setTasks([task]);
      const moved = vi.fn();
      fixture.componentInstance.statusChangeRequested.subscribe(moved);

      drop(TaskStatus.DONE);

      expect(moved).toHaveBeenCalledExactlyOnceWith({
        task,
        status: TaskStatus.DONE,
      });
    });

    it('should ignore drops in the original column', async () => {
      await setTasks([task]);
      const moved = vi.fn();
      fixture.componentInstance.statusChangeRequested.subscribe(moved);

      drop(task.status);

      expect(moved).not.toHaveBeenCalled();
    });

    it('should ignore drops outside the target column', async () => {
      await setTasks([task]);
      const moved = vi.fn();
      fixture.componentInstance.statusChangeRequested.subscribe(moved);

      drop(TaskStatus.DONE, false);

      expect(moved).not.toHaveBeenCalled();
    });

    it('should delay dragging only for touch input', async () => {
      await setTasks([task]);
      const card = fixture.debugElement.query(By.directive(CdkDrag));

      expect(card.injector.get(CdkDrag).dragStartDelay).toEqual({
        touch: 300,
        mouse: 0,
      });
    });

    it.each([true, false])(
      'should set drag disabled to %s for the matching pending state',
      async (pending) => {
        await setTasks([{ ...task, pending }]);
        const card = fixture.debugElement.query(By.directive(CdkDrag));

        expect(card.injector.get(CdkDrag).disabled).toBe(pending);
      },
    );
  });
});
