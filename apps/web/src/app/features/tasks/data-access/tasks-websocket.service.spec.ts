import { TestBed } from '@angular/core/testing';
import { type Task, TaskEvent, TaskStatus } from '@task-manager/contracts';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { WebSocketService } from '../../../core/websocket';
import { TasksWebSocketService } from './tasks-websocket.service';

describe('TasksWebSocketService', () => {
  afterEach(() => vi.restoreAllMocks());

  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: '',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };

  it.each([
    { event: TaskEvent.CREATED, data: task, invalid: { id: task.id } },
    {
      event: TaskEvent.UPDATED,
      data: { ...task, version: 2 },
      invalid: { ...task, status: 'UNKNOWN' },
    },
    { event: TaskEvent.DELETED, data: { id: task.id }, invalid: { id: -1 } },
  ])(
    'should ignore malformed payloads and forward the next valid $event',
    ({ event, data, invalid }) => {
      const streams: Record<string, Subject<unknown>> = {
        [TaskEvent.CREATED]: new Subject(),
        [TaskEvent.UPDATED]: new Subject(),
        [TaskEvent.DELETED]: new Subject(),
      };
      TestBed.configureTestingModule({
        providers: [
          {
            provide: WebSocketService,
            useValue: { on: (name: string) => streams[name] },
          },
        ],
      });
      const warn = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);
      const receive = vi.fn();
      const subscription = TestBed.inject(
        TasksWebSocketService,
      ).events$.subscribe(receive);
      streams[event].next(invalid);
      expect(receive).not.toHaveBeenCalled();

      streams[event].next(data);
      expect(receive).toHaveBeenCalledExactlyOnceWith({ event, data });
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        'Invalid WebSocket event',
        event,
        expect.any(Array),
      );
      subscription.unsubscribe();
    },
  );
});
