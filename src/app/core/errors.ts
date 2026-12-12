import { HttpErrorResponse } from '@angular/common/http';

/**
 * The API does not send error messages (Spring hides them by default), so the text shown to the
 * user comes from the status code plus what the screen was doing.
 */
export function describeError(err: unknown, fallback: string, byStatus: Record<number, string> = {}): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Cannot reach the server. Check that the stack is running.';
    }
    if (byStatus[err.status]) {
      return byStatus[err.status];
    }
    if (err.status === 429) {
      return 'Too many attempts. Please wait a moment.';
    }
    if (err.status >= 500) {
      return 'The server had a problem. Please try again in a moment.';
    }
  }
  return fallback;
}
