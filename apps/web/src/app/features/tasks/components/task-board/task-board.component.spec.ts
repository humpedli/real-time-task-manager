import { ComponentFixture, TestBed } from '@angular/core/testing';
import { type Task, TaskStatus } from '@task-manager/contracts';
import { TASK_STATUS_CONFIG } from '../../config/task-status.config';
import { TaskBoardComponent } from './task-board.component';

describe('TaskBoardComponent', () => {
  let fixture: ComponentFixture<TaskBoardComponent>;
  let element: HTMLElement;

  const task: Task = {
    id: 1,
    title: 'Review shelf labels',
    description: 'Check shelf labels for accuracy.',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T11:00:00.000Z',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskBoardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskBoardComponent);
    element = fixture.nativeElement;
  });

  async function setTasks(tasks: readonly Task[]): Promise<void> {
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

      expect(column.textContent).toContain('No tasks');
      expect(column.querySelector('header span')?.textContent?.trim()).toBe(
        '0',
      );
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

    expect(todo.querySelector('header span')?.textContent?.trim()).toBe('2');
    expect(done.querySelector('header span')?.textContent?.trim()).toBe('1');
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
});
