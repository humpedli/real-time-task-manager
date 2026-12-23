import { Component, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { TaskViewMode } from '../../models/task-view-mode.type';
import { SelectButton } from 'primeng/selectbutton';
import { TaskStatus } from '@task-manager/contracts';
import { TASK_STATUS_OPTIONS } from '../../config/task-status.config';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';

@Component({
  selector: 'app-task-toolbar',
  imports: [FormsModule, SelectButton, IconField, InputIcon, InputText, Select],
  templateUrl: './task-toolbar.component.html',
  styleUrl: './task-toolbar.component.scss',
})
export class TaskToolbarComponent {
  readonly view = model.required<TaskViewMode>();
  readonly search = model.required<string>();
  readonly status = model.required<TaskStatus | null>();

  protected readonly statusOptions = TASK_STATUS_OPTIONS;

  protected readonly viewOptions = [
    { label: 'Board', value: 'board', icon: 'pi pi-th-large' },
    { label: 'List', value: 'list', icon: 'pi pi-list' },
  ] satisfies { label: string; value: TaskViewMode; icon: string }[];
}
