import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { type Task, TaskStatus } from '@task-manager/contracts';
import { Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TasksStore } from '../../data-access/tasks.store';
import { TaskDeleteDialogComponent } from './task-delete-dialog.component';

describe('TaskDeleteDialogComponent', () => {
  let fixture: ComponentFixture<TaskDeleteDialogComponent>;
  let dialog: HTMLElement;
  const remove = vi.fn<TasksStore['remove']>();
  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: '',
    status: TaskStatus.TODO,
    version: 7,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T11:00:00.000Z',
  };

  beforeEach(async () => {
    remove.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: TasksStore, useValue: { remove } }],
    });
    fixture = TestBed.createComponent(TaskDeleteDialogComponent);
    fixture.componentRef.setInput('task', task);
    await fixture.whenStable();
    dialog = fixture.nativeElement.querySelector('[role="dialog"]');
  });

  function button(label: string) {
    const match = Array.from(dialog.querySelectorAll('button')).find(
      (element) => element.textContent.trim() === label,
    );
    if (!match) throw new Error('Missing button: ' + label);
    return match;
  }

  it('should identify the task and allow cancellation without deleting', async () => {
    expect(dialog.textContent).toContain('T-106 — Review shelf labels');
    button('Cancel').click();
    await fixture.whenStable();
    expect(remove).not.toHaveBeenCalled();
    expect(dialog.isConnected).toBe(false);
  });

  it('should submit the original version once and block actions until success', async () => {
    const response = new Subject<void>();
    remove.mockReturnValue(response);
    const confirm = button('Delete');
    confirm.click();
    confirm.click();
    await fixture.whenStable();
    expect(remove).toHaveBeenCalledExactlyOnceWith(task.id, task.version);
    expect(confirm.disabled).toBe(true);
    expect(button('Cancel').disabled).toBe(true);
    expect(confirm.querySelector('.pi-spinner')).not.toBeNull();
    expect(dialog.isConnected).toBe(true);

    response.next();
    await Promise.resolve();
    await fixture.whenStable();
    expect(dialog.isConnected).toBe(false);
  });

  it.each([
    [404, 'already been deleted'],
    [409, 'modified by another user'],
  ] as const)(
    'should only allow closing after HTTP %i',
    async (status, message) => {
      remove.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status })),
      );
      button('Delete').click();
      await fixture.whenStable();

      expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
        message,
      );
      const labels = Array.from(dialog.querySelectorAll('button'), (b) =>
        b.textContent.trim(),
      ).filter(Boolean);
      expect(labels).toEqual(['Close']);
      button('Close').click();
      await fixture.whenStable();
      expect(dialog.isConnected).toBe(false);
      expect(remove).toHaveBeenCalledTimes(1);
    },
  );

  it('should clear the failure message on retry and keep the original version', async () => {
    const retry = new Subject<void>();
    remove
      .mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      )
      .mockReturnValueOnce(retry);
    button('Delete').click();
    await fixture.whenStable();
    expect(dialog.textContent).toContain('Failed to delete task');
    expect(button('Cancel').disabled).toBe(false);

    button('Delete').click();
    await fixture.whenStable();
    expect(remove).toHaveBeenNthCalledWith(2, task.id, task.version);
    expect(dialog.querySelector('[role="alert"]')).toBeNull();
    retry.next();
    await Promise.resolve();
    await fixture.whenStable();
    expect(dialog.isConnected).toBe(false);
  });
});
