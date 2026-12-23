import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';
import { isSameOrigin } from './is-same-origin';

export class SameOriginIoAdapter extends IoAdapter {
  override createIOServer(port: number, options?: ServerOptions): Server {
    const trustProxy = process.env['TRUST_PROXY'] === 'true';

    const allowRequest: ServerOptions['allowRequest'] = (request, callback) =>
      callback(null, isSameOrigin(request, trustProxy));

    // Nest omits the options when no gateway declares any.
    return super.createIOServer(port, {
      ...(options as ServerOptions),
      allowRequest,
    });
  }
}
