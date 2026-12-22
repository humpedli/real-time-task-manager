import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SelectButton } from 'primeng/selectbutton';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { TasksApiService } from './data-access/tasks-api.service';
import { TasksPageComponent } from './tasks-page.component';

describe('TasksPageComponent', () => {
  let fixture: ComponentFixture<TasksPageComponent>;
  let element: HTMLElement;
  const findAll = vi.fn<TasksApiService['findAll']>();

  beforeEach(async () => {
    findAll.mockReset().mockReturnValue(of([]));
    TestBed.configureTestingModule({
      providers: [{ provide: TasksApiService, useValue: { findAll } }],
    });
    fixture = TestBed.createComponent(TasksPageComponent);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('should open the board by default', () => {
    expect(element.querySelector('app-task-board')).toBeTruthy();
    expect(element.querySelector('app-task-list')).toBeNull();
  });

  it('should switch between views without reloading the tasks', async () => {
    const toggle = fixture.debugElement.query(By.directive(SelectButton));
    toggle.triggerEventHandler('ngModelChange', 'list');
    await fixture.whenStable();
    expect(element.querySelector('app-task-list')).toBeTruthy();
    expect(element.querySelector('app-task-board')).toBeNull();

    toggle.triggerEventHandler('ngModelChange', 'board');
    await fixture.whenStable();
    expect(element.querySelector('app-task-board')).toBeTruthy();
    expect(element.querySelector('app-task-list')).toBeNull();
    expect(findAll).toHaveBeenCalledTimes(1);
  });
});
