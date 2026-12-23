import { Component, input, output } from '@angular/core';
import type { MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { ButtonDirective } from 'primeng/button';

@Component({
  selector: 'app-task-actions',
  imports: [Menu, ButtonDirective],
  templateUrl: './task-actions.component.html',
  styleUrl: './task-actions.component.scss',
})
export class TaskActionsComponent {
  readonly taskId = input.required<number>();
  readonly disabled = input(false);

  readonly editRequested = output<void>();
  readonly deleteRequested = output<void>();

  protected readonly items: MenuItem[] = [
    {
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: () => this.editRequested.emit(),
    },
    {
      label: 'Delete',
      icon: 'pi pi-trash',
      command: () => this.deleteRequested.emit(),
    },
  ];
}
