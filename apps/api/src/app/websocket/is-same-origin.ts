import type { IncomingMessage } from 'node:http';
import { TLSSocket } from 'node:tls';

export function isSameOrigin({
  headers,
  socket,
}: Pick<IncomingMessage, 'headers' | 'socket'>): boolean {
  const { origin, host } = headers;

  // Browsers always send Origin on WebSocket handshakes, other clients may not.
  if (origin === undefined) {
    return true;
  }
  if (!host) {
    return false;
  }

  // Both local proxies preserve Host and use the same scheme as the API.
  const scheme = socket instanceof TLSSocket ? 'https' : 'http';
  try {
    return origin === new URL(`${scheme}://${host}`).origin;
  } catch {
    return false;
  }
}
