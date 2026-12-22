import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { type Task, TaskStatus } from '@task-manager/contracts';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { EMPTY, of, throwError } from 'rxjs';
import { TaskBoardComponent } from './components/task-board/task-board.component';
import { vi } from 'vitest';
import { TaskToolbarComponent } from './components/task-toolbar/task-toolbar.component';
import { TasksApiService } from './data-access/tasks-api.service';
import { TasksWebsocketService } from './data-access/tasks-websocket.service';
import { TasksPageComponent } from './tasks-page.component';

describe('TasksPageComponent', () => {
  let fixture: ComponentFixture<TasksPageComponent>;
  let element: HTMLElement;
  let toolbar: TaskToolbarComponent;
  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: 'Verify prices',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };
  const tasks: Task[] = [
    task,
    {
      ...task,
      id: 107,
      title: 'Print shelf labels',
      description: '',
      status: TaskStatus.DONE,
    },
    {
      ...task,
      id: 108,
      title: 'Check stock',
      description: '',
      status: TaskStatus.DONE,
    },
  ];
  const findAll = vi.fn<TasksApiService['findAll']>();

  const update = vi.fn<TasksApiService['update']>();

  beforeEach(async () => {
    update.mockReset();
    findAll.mockReset().mockReturnValue(of(tasks));
    TestBed.configureTestingModule({
      providers: [
        MessageService,
        { provide: TasksWebsocketService, useValue: { events$: EMPTY } },
        { provide: TasksApiService, useValue: { findAll, update } },
      ],
    });
    fixture = TestBed.createComponent(TasksPageComponent);
    element = fixture.nativeElement;
    toolbar = fixture.debugElement.query(
      By.directive(TaskToolbarComponent),
    ).componentInstance;
    await fixture.whenStable();
  });

  it('should open the board by default', () => {
    expect(element.querySelector('app-task-board')).toBeTruthy();
    expect(element.querySelector('app-task-list')).toBeNull();
  });

  it.each([
    [404, 'info', 'Task deleted'],
    [409, 'warn', 'Task modified'],
    [500, 'error', 'Status update failed'],
  ] as const)(
    'should show a toast and keep the board visible after HTTP %i',
    async (status, severity, summary) => {
      const toast = vi.spyOn(TestBed.inject(MessageService), 'add');
      update.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status })),
      );
      const board: TaskBoardComponent = fixture.debugElement.query(
        By.directive(TaskBoardComponent),
      ).componentInstance;

      board.taskMoved.emit({ task, status: TaskStatus.DONE });
      await fixture.whenStable();

      expect(toast).toHaveBeenCalledExactlyOnceWith({
        severity,
        summary,
        detail: expect.stringContaining('T-106'),
      });
      expect(element.querySelector('app-task-board')).toBeTruthy();
    },
  );

  it('should switch between views without reloading the tasks', async () => {
    toolbar.view.set('list');
    await fixture.whenStable();
    expect(element.querySelector('app-task-list')).toBeTruthy();
    expect(element.querySelector('app-task-board')).toBeNull();

    toolbar.view.set('board');
    await fixture.whenStable();
    expect(element.querySelector('app-task-board')).toBeTruthy();
    expect(element.querySelector('app-task-list')).toBeNull();
    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['title', '  ReViEw  '],
    ['description', 'PRICES'],
    ['numeric ID', '106'],
    ['prefixed ID', 'T-106'],
  ])('should match a task by %s', async (_field, query) => {
    toolbar.search.set(query);
    await fixture.whenStable();
    const cards = element.querySelectorAll('app-task-card');
    expect(cards).toHaveLength(1);
    expect(cards[0].textContent).toContain(task.title);
  });

  it('should restore all tasks when a search with no matches becomes blank', async () => {
    toolbar.search.set('missing');
    await fixture.whenStable();
    expect(element.querySelectorAll('app-task-card')).toHaveLength(0);

    toolbar.search.set('   ');
    await fixture.whenStable();
    expect(element.querySelectorAll('app-task-card')).toHaveLength(
      tasks.length,
    );
  });

  it('should require both filters to match and keep the status when search is cleared', async () => {
    toolbar.view.set('list');
    toolbar.status.set(TaskStatus.DONE);
    toolbar.search.set('shelf');
    await fixture.whenStable();
    const ids = () =>
      Array.from(element.querySelectorAll('tbody td:first-child'), (cell) =>
        cell.textContent.trim(),
      );
    expect(ids()).toEqual(['T-107']);

    toolbar.search.set('');
    await fixture.whenStable();
    expect(ids()).toEqual(['T-108', 'T-107']);
    expect(findAll).toHaveBeenCalledTimes(1);
  });
});
