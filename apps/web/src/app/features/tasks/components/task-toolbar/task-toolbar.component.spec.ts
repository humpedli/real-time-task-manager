import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TaskStatus } from '@task-manager/contracts';
import { Select } from 'primeng/select';
import { vi } from 'vitest';
import { TaskToolbarComponent } from './task-toolbar.component';

describe('TaskToolbarComponent', () => {
  let component: TaskToolbarComponent;
  let fixture: ComponentFixture<TaskToolbarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskToolbarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskToolbarComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('view', 'board');
    fixture.componentRef.setInput('search', '');
    fixture.componentRef.setInput('status', null);
    await fixture.whenStable();
  });

  it('should emit the search text as the user types and clears the field', () => {
    const changed = vi.fn();
    component.search.subscribe(changed);
    const input: HTMLInputElement = fixture.debugElement.query(
      By.css('input[type="search"]'),
    ).nativeElement;

    input.value = 'Shelf';
    input.dispatchEvent(new Event('input'));
    expect(changed).toHaveBeenLastCalledWith('Shelf');

    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect(changed).toHaveBeenLastCalledWith('');
  });

  it('should show the status filter only in list view', async () => {
    const filter = () => fixture.debugElement.query(By.directive(Select));
    expect(filter()).toBeNull();

    fixture.componentRef.setInput('view', 'list');
    await fixture.whenStable();
    expect(filter()).toBeTruthy();

    fixture.componentRef.setInput('view', 'board');
    await fixture.whenStable();
    expect(filter()).toBeNull();
  });

  it('should emit the selected status and null when cleared', async () => {
    fixture.componentRef.setInput('view', 'list');
    await fixture.whenStable();
    const changed = vi.fn();
    component.status.subscribe(changed);
    const filter = fixture.debugElement.query(By.directive(Select));

    filter.triggerEventHandler('ngModelChange', TaskStatus.IN_PROGRESS);
    expect(changed).toHaveBeenLastCalledWith(TaskStatus.IN_PROGRESS);

    filter.triggerEventHandler('ngModelChange', null);
    expect(changed).toHaveBeenLastCalledWith(null);
  });
});
