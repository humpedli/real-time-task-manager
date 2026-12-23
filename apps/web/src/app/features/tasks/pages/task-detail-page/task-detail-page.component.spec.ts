import { HttpErrorResponse } from '@angular/common/http';
import { By } from '@angular/platform-browser';
import { TaskBoardComponent } from '../../components/task-board/task-board.component';
import { TaskStatusSelectComponent } from '../../components/task-status-select/task-status-select.component';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TaskEvent, TaskStatus, type Task } from '@task-manager/contracts';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TasksApiService } from '../../data-access/tasks-api.service';
import { TasksWebSocketService } from '../../data-access/tasks-websocket.service';
import type { TaskWebSocketEvent } from '../../models/task-websocket-event.type';
import { tasksRoutes } from '../../tasks.routes';
import { makeTask } from '../../testing/make-task';

describe('TaskDetailPageComponent', () => {
  const task = makeTask({
    description: 'First\nSecond',
    updatedAt: '2026-12-20T11:00:00.000Z',
  });
  const findOne = vi.fn<TasksApiService['findOne']>();
  const update = vi.fn<TasksApiService['update']>();
  let events$: Subject<TaskWebSocketEvent>;
  let connected$: Subject<void>;
  let harness: RouterTestingHarness;
  beforeEach(async () => {
    events$ = new Subject();
    connected$ = new Subject();
    update.mockReset();
    findOne.mockReset().mockReturnValue(of(task));
    TestBed.configureTestingModule({
      providers: [
        MessageService,
        provideRouter(
          [{ path: 'tasks', children: tasksRoutes }],
          withComponentInputBinding(),
        ),
        {
          provide: TasksApiService,
          useValue: { findOne, findAll: () => of([task]), update },
        },
        { provide: TasksWebSocketService, useValue: { events$, connected$ } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it('keeps a board move pending across navigation until the save finishes', async () => {
    const response = new Subject<Task>();
    update.mockReturnValue(response);
    await harness.navigateByUrl('/tasks');
    const board: TaskBoardComponent = harness.fixture.debugElement.query(
      By.directive(TaskBoardComponent),
    ).componentInstance;
    board.statusChangeRequested.emit({ task, status: TaskStatus.DONE });

    await harness.navigateByUrl('/tasks/106');
    const select: TaskStatusSelectComponent =
      harness.fixture.debugElement.query(
        By.directive(TaskStatusSelectComponent),
      ).componentInstance;
    expect(select.item()).toMatchObject({
      status: TaskStatus.DONE,
      pending: true,
    });

    const saved = { ...task, status: TaskStatus.DONE, version: 2 };
    response.next(saved);
    response.complete();
    harness.detectChanges();
    expect(select.item()).toEqual({ ...saved, pending: false });
  });

  it('loads one task by URL with line breaks and both timestamps', async () => {
    await harness.navigateByUrl('/tasks/106');
    expect(findOne).toHaveBeenCalledExactlyOnceWith(106);
    const page = harness.fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.whitespace-pre-wrap')?.textContent).toContain(
      task.description,
    );
    expect(
      Array.from(page.querySelectorAll('time'), (time) => time.dateTime),
    ).toEqual([task.createdAt, task.updatedAt]);
  });

  it('keeps newer events over late responses and handles deletion without refetching', async () => {
    const response = new Subject<Task>();
    findOne.mockReturnValueOnce(response);
    await harness.navigateByUrl('/tasks/106');
    events$.next({
      event: TaskEvent.UPDATED,
      data: { ...task, title: 'New title', version: 2 },
    });
    response.next(task);
    response.complete();
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('New title');
    events$.next({ event: TaskEvent.DELETED, data: { id: 106 } });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Task not found');
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  it('refreshes only the current task on reconnect', async () => {
    await harness.navigateByUrl('/tasks/106');
    findOne.mockReturnValue(of(makeTask({ id: 107, title: 'Other' })));
    await harness.navigateByUrl('/tasks/107');
    connected$.next();
    expect(findOne.mock.calls).toEqual([[106], [107], [107]]);
    expect(harness.routeNativeElement?.textContent).toContain('Other');
  });

  it('retries a failed request', async () => {
    findOne.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    await harness.navigateByUrl('/tasks/106');
    const page = harness.fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Failed to load task');
    page.querySelector('button')?.click();
    harness.detectChanges();
    expect(page.textContent).toContain(task.title);
  });

  it('shows a missing task for a 404', async () => {
    findOne.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    await harness.navigateByUrl('/tasks/106');
    expect(harness.routeNativeElement?.textContent).toContain('Task not found');
  });
});
