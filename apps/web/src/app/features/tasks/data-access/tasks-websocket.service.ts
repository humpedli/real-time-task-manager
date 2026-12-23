import { inject, Service } from '@angular/core';
import { WebsocketService } from '../../../core/websocket';
import { filter, map, merge, Observable, tap } from 'rxjs';
import { TaskWebsocketEvent } from '../models/task-websocket-event.type';
import { ZodType } from 'zod';
import {
  TaskDeletedSchema,
  TaskEvent,
  TaskSchema,
} from '@task-manager/contracts';

@Service()
export class TasksWebsocketService {
  private readonly websocket = inject(WebsocketService);

  readonly connected$ = this.websocket.connected$;

  readonly events$: Observable<TaskWebsocketEvent> = merge(
    this.listen(TaskEvent.CREATED, TaskSchema),
    this.listen(TaskEvent.UPDATED, TaskSchema),
    this.listen(TaskEvent.DELETED, TaskDeletedSchema),
  );

  private listen<TEvent extends TaskWebsocketEvent['event'], TData>(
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
