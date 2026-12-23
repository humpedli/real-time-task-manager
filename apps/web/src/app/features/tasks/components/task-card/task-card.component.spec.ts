import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { TaskViewModel } from '../../models/task-view.model';
import { TaskCardComponent } from './task-card.component';
import { makeTask } from '../../testing/make-task';

describe('TaskCardComponent', () => {
  let fixture: ComponentFixture<TaskCardComponent>;
  let element: HTMLElement;

  const task: TaskViewModel = {
    ...makeTask({
      updatedAt: '2026-12-19T11:00:00.000Z',
    }),
    pending: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([])],
      imports: [TaskCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskCardComponent);
    fixture.componentRef.setInput('task', task);
    element = fixture.nativeElement;

    await fixture.whenStable();
  });

  it('should display the task details', () => {
    expect(element.textContent).toContain('T-106');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/tasks/106');

    expect(element.querySelector('h3')?.textContent?.trim()).toBe(task.title);

    expect(element.querySelector('p')?.textContent?.trim()).toBe(
      task.description,
    );
  });

  it('should hide the description when it is empty', async () => {
    fixture.componentRef.setInput('task', {
      ...task,
      description: '',
    });

    await fixture.whenStable();

    expect(element.querySelector('p')).toBeNull();
  });

  it('should display the last update timestamp', () => {
    const time = element.querySelector('time');

    expect(time?.getAttribute('datetime')).toBe(task.updatedAt);
    expect(time?.textContent?.trim()).toBeTruthy();
  });

  it('should show saving feedback only while a move is pending', async () => {
    for (const pending of [true, false]) {
      fixture.componentRef.setInput('task', { ...task, pending });
      await fixture.whenStable();

      expect(element.querySelector('article')?.getAttribute('aria-busy')).toBe(
        String(pending),
      );
      expect(element.querySelector('output')?.textContent?.trim()).toBe(
        pending ? 'Saving…' : '',
      );
    }
  });
});
