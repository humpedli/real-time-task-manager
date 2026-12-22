import { HttpErrorResponse } from '@angular/common/http';

export type TaskError = 'not-found' | 'conflict' | 'unknown';

export function getTaskError(error: unknown): TaskError {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 404:
        return 'not-found';
      case 409:
        return 'conflict';
    }
  }

  return 'unknown';
}
