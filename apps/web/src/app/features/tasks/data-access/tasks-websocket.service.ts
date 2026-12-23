import { inject, Service } from '@angular/core';
import { WebSocketService } from '../../../core/websocket';
import { filter, map, merge, Observable, tap } from 'rxjs';
import { TaskWebSocketEvent } from '../models/task-websocket-event.type';
import { ZodType } from 'zod';
import {
  TaskDeletedSchema,
  TaskEvent,
  TaskSchema,
} from '@task-manager/contracts';

@Service()
export class TasksWebSocketService {
  private readonly websocket = inject(WebSocketService);

  readonly connected$ = this.websocket.connected$;

  readonly events$: Observable<TaskWebSocketEvent> = merge(
    this.listen(TaskEvent.CREATED, TaskSchema),
    this.listen(TaskEvent.UPDATED, TaskSchema),
    this.listen(TaskEvent.DELETED, TaskDeletedSchema),
  );

  private listen<TEvent extends TaskWebSocketEvent['event'], TData>(
    event: TEvent,
    schema: ZodType<TData>,
  ): Observable<{ event: TEvent; data: TData }> {
    return this.websocket.on(event).pipe(
      map((data) => schema.safeParse(data)),
      tap((result) => {
        if (!result.success) {
          console.warn(
            'Invalid WebSocket event',
            event,
            result.error.issues.map(({ code, path }) => ({ code, path })),
          );
        }
      }),
      filter((result) => result.success),
      map((result) => ({
        event,
        data: result.data,
      })),
    );
  }
}
