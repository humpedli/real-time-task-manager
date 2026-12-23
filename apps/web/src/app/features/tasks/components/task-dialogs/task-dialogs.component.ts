import { Component, model } from '@angular/core';
import { TaskDialog } from '../../models/task-dialog.type';
import { TaskFormDialogComponent } from '../task-form-dialog/task-form-dialog.component';
import { TaskDeleteDialogComponent } from '../task-delete-dialog/task-delete-dialog.component';

@Component({
  selector: 'app-task-dialogs',
  imports: [TaskFormDialogComponent, TaskDeleteDialogComponent],
  templateUrl: './task-dialogs.component.html',
})
export class TaskDialogsComponent {
  readonly taskDialog = model<TaskDialog | null>(null);
}
