import { ComponentFixture, TestBed } from '@angular/core/testing';
import { type Task, TaskStatus } from '@task-manager/contracts';
import { TaskCardComponent } from './task-card.component';

describe('TaskCardComponent', () => {
  let fixture: ComponentFixture<TaskCardComponent>;
  let element: HTMLElement;

  const task: Task = {
    id: 106,
    title: 'Review shelf labels',
    description: 'Check shelf labels for accuracy.',
    status: TaskStatus.TODO,
    version: 1,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T11:00:00.000Z',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskCardComponent);
    fixture.componentRef.setInput('task', task);
    element = fixture.nativeElement;

    await fixture.whenStable();
  });

  it('should display the task details', () => {
    expect(element.textContent).toContain('T-106');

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
});
