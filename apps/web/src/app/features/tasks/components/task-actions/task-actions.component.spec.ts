import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskActionsComponent } from './task-actions.component';

describe('TaskActionsComponent', () => {
  let fixture: ComponentFixture<TaskActionsComponent>;
  let button: HTMLButtonElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(TaskActionsComponent);
    fixture.componentRef.setInput('taskId', 106);
    await fixture.whenStable();
    button = fixture.nativeElement.querySelector('button');
  });

  it('should identify the task in the menu button label', () => {
    expect(button.getAttribute('aria-label')).toBe('Actions for task T-106');
    expect(button.disabled).toBe(false);
  });

  it('should prevent opening the menu while disabled', async () => {
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});
