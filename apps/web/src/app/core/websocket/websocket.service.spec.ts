import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Socket } from 'socket.io-client';
import { WebsocketService } from './websocket.service';

describe('WebsocketService', () => {
  let service: WebsocketService;
  let socket: Socket;

  function emit(event: string, data?: unknown) {
    for (const listener of socket.listeners(event)) listener(data);
  }

  beforeEach(() => {
    const connect = vi.spyOn(Socket.prototype, 'connect').mockReturnThis();
    service = TestBed.inject(WebsocketService);
    const client = connect.mock.contexts[0];
    if (!(client instanceof Socket)) throw new Error('Socket did not connect');
    socket = client;
  });

  afterEach(() => vi.restoreAllMocks());

  it('should start connecting and become connected on connect', () => {
    expect(socket.connect).toHaveBeenCalledOnce();
    expect(service.connectionStatus()).toBe('connecting');
    emit('connect');
    expect(service.connectionStatus()).toBe('connected');
  });

  it.each(['disconnect', 'connect_error'])(
    'should recover from %s while automatic retries are active',
    (event) => {
      vi.spyOn(socket, 'active', 'get').mockReturnValue(true);
      emit('connect');
      emit(event);
      expect(service.connectionStatus()).toBe('reconnecting');
      emit('connect');
      expect(service.connectionStatus()).toBe('connected');
    },
  );

  it.each(['disconnect', 'connect_error'])(
    'should report disconnected after %s when retries stop',
    (event) => {
      vi.spyOn(socket, 'active', 'get').mockReturnValue(false);
      emit(event);
      expect(service.connectionStatus()).toBe('disconnected');
    },
  );

  it('should attach a listener on subscription and remove only that listener on unsubscribe', () => {
    const events = service.on('message');
    const receive = vi.fn();
    expect(socket.listeners('message')).toHaveLength(0);

    const subscription = events.subscribe(receive);
    emit('message', { id: 106 });
    expect(receive).toHaveBeenCalledExactlyOnceWith({ id: 106 });

    subscription.unsubscribe();
    expect(socket.listeners('message')).toHaveLength(0);
    expect(socket.listeners('connect')).toHaveLength(1);
  });

  it('should clean up the socket when destroyed', () => {
    const disconnect = vi.spyOn(socket, 'disconnect').mockReturnThis();
    TestBed.resetTestingModule();
    expect(socket.listeners('connect')).toHaveLength(0);
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
