import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { WebSocketGateway } from '@nestjs/websockets';
import { io } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setupApp } from '../app.setup';

// Not tied to any feature: every gateway must be protected.
@WebSocketGateway({ transports: ['websocket'] })
class ProbeGateway {}

describe('SameOriginIoAdapter', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [ProbeGateway],
    }).compile();

    app = module.createNestApplication();
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  function connects(origin: string): Promise<boolean> {
    const client = io(url, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: { origin },
    });

    return new Promise<boolean>((resolve) => {
      client.once('connect', () => resolve(true));
      client.once('connect_error', () => resolve(false));
    }).finally(() => client.disconnect());
  }

  it('accepts the same origin', async () => {
    await expect(connects(url)).resolves.toBe(true);
  });

  it('rejects a different scheme on the same host and port', async () => {
    await expect(connects(url.replace('http:', 'https:'))).resolves.toBe(false);
  });

  it('rejects a foreign origin', async () => {
    await expect(connects('https://evil.example')).resolves.toBe(false);
  });
});
