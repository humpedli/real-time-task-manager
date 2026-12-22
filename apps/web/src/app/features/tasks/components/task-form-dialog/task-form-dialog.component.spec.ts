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
  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: '',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };

  beforeEach(async () => {
    create.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: TasksStore, useValue: { create } }],
    });
    fixture = TestBed.createComponent(TaskFormDialogComponent);
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
    form = fixture.nativeElement.querySelector('form');
    title = form.querySelector('input') as HTMLInputElement;
  });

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
    ).toContain('Failed to create task');
    await submitForm();
    expect(create).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.visible()).toBe(false);
  });
});
