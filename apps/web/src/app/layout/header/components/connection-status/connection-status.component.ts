import { Component, computed, inject } from '@angular/core';
import { ConnectionStatus, WebsocketService } from '../../../../core/websocket';

const CONNECTION_STATUS_CONFIG = {
  connecting: {
    label: 'Connecting…',
    color: 'bg-amber-500',
  },
  connected: {
    label: 'Live',
    color: 'bg-green-500',
  },
  reconnecting: {
    label: 'Reconnecting…',
    color: 'bg-amber-500',
  },
  disconnected: {
    label: 'Disconnected',
    color: 'bg-red-500',
  },
} satisfies Record<ConnectionStatus, { label: string; color: string }>;

@Component({
  selector: 'app-connection-status',
  imports: [],
  templateUrl: './connection-status.component.html',
  styleUrl: './connection-status.component.scss',
})
export class ConnectionStatusComponent {
  private readonly websocket = inject(WebsocketService);

  protected readonly status = computed(
    () => CONNECTION_STATUS_CONFIG[this.websocket.connectionStatus()],
  );
}
