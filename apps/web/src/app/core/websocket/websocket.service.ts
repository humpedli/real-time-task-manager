import { OnDestroy, Service, signal } from '@angular/core';
import { io } from 'socket.io-client';
import { ConnectionStatus } from './connection-status.type';
import { fromEvent, Observable } from 'rxjs';

@Service()
export class WebSocketService implements OnDestroy {
  private readonly socket = io({
    transports: ['websocket'],
    autoConnect: false,
  });

  private readonly _connectionStatus = signal<ConnectionStatus>('connecting');

  readonly connectionStatus = this._connectionStatus.asReadonly();

  readonly connected$ = this.on('connect');

  constructor() {
    const handleDisconnection = () => {
      this._connectionStatus.set(
        this.socket.active ? 'reconnecting' : 'disconnected',
      );
    };

    this.socket.on('connect', () => {
      this._connectionStatus.set('connected');
    });

    this.socket.on('disconnect', handleDisconnection);
    this.socket.on('connect_error', handleDisconnection);

    this.socket.connect();
  }

  on(event: string): Observable<unknown> {
    return fromEvent<unknown>(this.socket, event);
  }

  ngOnDestroy(): void {
    this.socket.removeAllListeners();
    this.socket.disconnect();
  }
}
