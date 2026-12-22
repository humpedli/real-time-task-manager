import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';
import {
  type ServerToClientEvents,
  Task,
  TaskDeleted,
  TaskEvent,
} from '@task-manager/contracts';
import { OnEvent } from '@nestjs/event-emitter';

@WebSocketGateway({
  transports: ['websocket'],
})
export class TasksGateway {
  @WebSocketServer()
  private readonly server!: Server<Record<never, never>, ServerToClientEvents>;

  @OnEvent(TaskEvent.CREATED)
  handleTaskCreated(task: Task): void {
    this.server.emit(TaskEvent.CREATED, task);
  }

  @OnEvent(TaskEvent.UPDATED)
  handleTaskUpdated(task: Task): void {
    this.server.emit(TaskEvent.UPDATED, task);
  }

  @OnEvent(TaskEvent.DELETED)
  handleTaskDeleted(data: TaskDeleted): void {
    this.server.emit(TaskEvent.DELETED, data);
  }
}
