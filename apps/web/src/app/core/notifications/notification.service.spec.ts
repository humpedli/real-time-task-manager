import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { vi } from 'vitest';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  it.each(['success', 'info', 'warn', 'error'] as const)(
    'should send a single %s toast to PrimeNG',
    (severity) => {
      const add = vi.fn<MessageService['add']>();
      TestBed.configureTestingModule({
        providers: [{ provide: MessageService, useValue: { add } }],
      });

      TestBed.inject(NotificationService)[severity]('Title', 'Details');

      expect(add).toHaveBeenCalledExactlyOnceWith({
        severity,
        summary: 'Title',
        detail: 'Details',
      });
    },
  );
});
