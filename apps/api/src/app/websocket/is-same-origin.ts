import type { IncomingMessage } from 'node:http';
import { TLSSocket } from 'node:tls';

export function isSameOrigin(
  { headers, socket }: Pick<IncomingMessage, 'headers' | 'socket'>,
  trustProxy = false,
): boolean {
  const { origin, host } = headers;

  // Browsers always send Origin on WebSocket handshakes, other clients may not.
  if (origin === undefined) {
    return true;
  }

  if (!host) {
    return false;
  }

  const forwardedProto = headers['x-forwarded-proto'];

  const scheme = trustProxy
    ? forwardedProto
    : socket instanceof TLSSocket
      ? 'https'
      : 'http';

  if (scheme !== 'http' && scheme !== 'https') {
    return false;
  }

  try {
    return origin === new URL(`${scheme}://${host}`).origin;
  } catch {
    return false;
  }
}
