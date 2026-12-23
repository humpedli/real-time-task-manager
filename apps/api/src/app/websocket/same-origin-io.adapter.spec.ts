import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { WebSocketGateway } from '@nestjs/websockets';
import { io } from 'socket.io-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupApp } from '../app.setup';

// Not tied to any feature: every gateway must be protected.
@WebSocketGateway({ transports: ['websocket'] })
class ProbeGateway {}

describe('SameOriginIoAdapter', () => {
  let app: INestApplication;

  async function startApp(trustProxy = false) {
    vi.stubEnv('TRUST_PROXY', String(trustProxy));
    const module = await Test.createTestingModule({
      providers: [ProbeGateway],
    }).compile();

    app = module.createNestApplication();
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    return app.getUrl();
  }

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app?.close();
  });

  function connects(
    url: string,
    origin: string,
    proto?: string,
  ): Promise<boolean> {
    const client = io(url, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: proto ? { origin, 'X-Forwarded-Proto': proto } : { origin },
    });

    return new Promise<boolean>((resolve) => {
      client.once('connect', () => resolve(true));
      client.once('connect_error', () => resolve(false));
    }).finally(() => client.disconnect());
  }

  it('accepts the same origin', async () => {
    const url = await startApp();
    await expect(connects(url, url)).resolves.toBe(true);
  });

  it('rejects a different scheme on the same host and port', async () => {
    const url = await startApp();
    const origin = url.replace('http:', 'https:');
    await expect(connects(url, origin)).resolves.toBe(false);
  });

  it('rejects a foreign origin', async () => {
    const url = await startApp();
    await expect(connects(url, 'https://evil.example')).resolves.toBe(false);
  });

  it('accepts an HTTPS origin forwarded by a trusted proxy', async () => {
    const url = await startApp(true);
    const origin = url.replace('http:', 'https:');
    await expect(connects(url, origin, 'https')).resolves.toBe(true);
  });
});
