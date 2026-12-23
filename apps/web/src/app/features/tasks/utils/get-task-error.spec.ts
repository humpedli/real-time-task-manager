import { HttpErrorResponse } from '@angular/common/http';
import { getTaskError } from './get-task-error';

describe('getTaskError', () => {
  it.each([
    [404, 'not-found'],
    [409, 'conflict'],
    [400, 'unknown'],
    [500, 'unknown'],
  ] as const)('maps HTTP %i to %s', (status, expected) => {
    expect(getTaskError(new HttpErrorResponse({ status }))).toBe(expected);
  });

  it('ignores status properties on non-HTTP errors', () => {
    expect(getTaskError({ status: 404 })).toBe('unknown');
  });
});
