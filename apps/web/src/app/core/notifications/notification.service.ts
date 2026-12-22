import { inject, Service } from '@angular/core';
import { MessageService } from 'primeng/api';

@Service()
export class NotificationService {
  private readonly messages = inject(MessageService);

  success(summary: string, detail?: string): void {
    this.messages.add({ severity: 'success', summary, detail });
  }

  info(summary: string, detail?: string): void {
    this.messages.add({ severity: 'info', summary, detail });
  }

  warn(summary: string, detail?: string): void {
    this.messages.add({ severity: 'warn', summary, detail });
  }

  error(summary: string, detail?: string): void {
    this.messages.add({ severity: 'error', summary, detail });
  }
}
