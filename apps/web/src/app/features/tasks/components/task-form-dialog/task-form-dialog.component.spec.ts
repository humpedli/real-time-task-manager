import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  type Task,
  TaskStatus,
  TaskConstraints,
} from '@task-manager/contracts';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TasksStore } from '../../data-access/tasks.store';
import { TaskFormDialogComponent } from './task-form-dialog.component';

describe('TaskFormDialogComponent', () => {
  let fixture: ComponentFixture<TaskFormDialogComponent>;
  let form: HTMLFormElement;
  let title: HTMLInputElement;
  const create = vi.fn<TasksStore['create']>();
  const update = vi.fn<TasksStore['update']>();
  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: '',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };

  beforeEach(() => {
    create.mockReset();
    update.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: TasksStore, useValue: { create, update } }],
    });
    fixture = TestBed.createComponent(TaskFormDialogComponent);
  });

  async function openDialog(original: Task | null = null) {
    fixture.componentRef.setInput('task', original);
    await fixture.whenStable();
    form = fixture.nativeElement.querySelector('form');
    title = form.querySelector('input') as HTMLInputElement;
  }

  function fill(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submitForm() {
    form.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
  }

  describe('create', () => {
    beforeEach(() => openDialog());

    it('should show the required error on empty submit and skip the request', async () => {
      expect(form.textContent).not.toContain('Title is required.');
      await submitForm();
      expect(form.textContent).toContain('Title is required.');
      expect(create).not.toHaveBeenCalled();
    });

    it('should reject a whitespace-only title after editing and leaving the field', async () => {
      fill(title, '   ');
      title.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      expect(form.textContent).toContain('Title is required.');
    });

    it('should reject values over the shared length limits', async () => {
      fill(title, 'x'.repeat(TaskConstraints.TITLE_MAX_LENGTH + 1));
      fill(
        form.querySelector('textarea') as HTMLTextAreaElement,
        'x'.repeat(TaskConstraints.DESCRIPTION_MAX_LENGTH + 1),
      );
      await submitForm();
      expect(form.textContent).toContain('Title cannot exceed');
      expect(form.textContent).toContain('Description cannot exceed');
      expect(create).not.toHaveBeenCalled();
    });

    it('should trim the title, use defaults and prevent duplicate submissions', async () => {
      const response = new Subject<Task>();
      create.mockReturnValue(response);
      fill(title, '  Review shelf labels  ');
      await submitForm();
      await submitForm();
      expect(create).toHaveBeenCalledExactlyOnceWith({
        title: task.title,
        description: '',
        status: TaskStatus.TODO,
      });
      expect(fixture.componentInstance.visible()).toBe(true);
      response.next(task);
      await fixture.whenStable();
      expect(fixture.componentInstance.visible()).toBe(false);
    });

    it('should keep the draft after failure and allow retrying without edits', async () => {
      create
        .mockReturnValueOnce(throwError(() => new Error()))
        .mockReturnValueOnce(of(task));
      fill(title, task.title);
      await submitForm();
      expect(fixture.componentInstance.visible()).toBe(true);
      expect(title.value).toBe(task.title);
      expect(
        fixture.nativeElement.querySelector('[role="alert"]')?.textContent,
      ).toContain('Failed to save task');
      await submitForm();
      expect(create).toHaveBeenCalledTimes(2);
      expect(fixture.componentInstance.visible()).toBe(false);
    });
  });

  describe('edit', () => {
    const original = {
      ...task,
      version: 7,
      description: 'Check prices',
      status: TaskStatus.IN_PROGRESS,
    };
    let save: HTMLButtonElement;
    let description: HTMLTextAreaElement;
    beforeEach(async () => {
      await openDialog(original);
      save = fixture.nativeElement.querySelector('button[type="submit"]');
      description = fixture.nativeElement.querySelector('textarea');
    });

    it('should keep saving disabled until the user edits a field', async () => {
      expect(title.value).toBe(original.title);
      expect(description.value).toBe(original.description);
      expect(save.disabled).toBe(true);
      fill(description, '');
      await fixture.whenStable();
      expect(save.disabled).toBe(false);
    });

    it('should reject an empty title without updating the task', async () => {
      fill(title, '   ');
      await submitForm();
      expect(form.textContent).toContain('Title is required.');
      expect(update).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    });

    it('should send all editable fields with the original version only once', async () => {
      const response = new Subject<Task>();
      update.mockReturnValue(response);
      fill(title, '  New title  ');
      await submitForm();
      expect(save.disabled).toBe(true);
      await submitForm();
      expect(create).not.toHaveBeenCalled();
      expect(update).toHaveBeenCalledExactlyOnceWith(original.id, {
        title: 'New title',
        description: original.description,
        status: original.status,
        version: original.version,
      });
      response.next({ ...original, title: 'New title', version: 8 });
      await fixture.whenStable();
      expect(fixture.componentInstance.visible()).toBe(false);
    });

    it.each([
      [404, 'deleted by another user'],
      [409, 'modified by another user'],
    ] as const)(
      'should preserve the draft and block resubmission after HTTP %i',
      async (status, message) => {
        update.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status })),
        );
        fill(title, 'My draft');
        fill(description, 'Keep these notes');
        await submitForm();

        const dialog: HTMLElement = fixture.nativeElement;
        expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
          message,
        );
        expect(title.value).toBe('My draft');
        expect(description.value).toBe('Keep these notes');
        expect(dialog.querySelector('button[type="submit"]')).toBeNull();

        await submitForm();
        expect(update).toHaveBeenCalledTimes(1);
        expect(fixture.componentInstance.visible()).toBe(true);
      },
    );

    it('should preserve a cleared description on failure and retry with the same version', async () => {
      update
        .mockReturnValueOnce(throwError(() => new Error('Network error')))
        .mockReturnValueOnce(of({ ...original, description: '', version: 8 }));
      fill(description, '');
      await submitForm();
      expect(description.value).toBe('');
      expect(save.disabled).toBe(false);
      expect(fixture.componentInstance.visible()).toBe(true);
      await submitForm();
      expect(update).toHaveBeenCalledTimes(2);
      expect(update).toHaveBeenLastCalledWith(original.id, {
        title: original.title,
        description: '',
        status: original.status,
        version: original.version,
      });
      expect(fixture.componentInstance.visible()).toBe(false);
    });
  });
});
