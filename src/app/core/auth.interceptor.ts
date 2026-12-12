import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from './auth.service';

/** Adds the JWT to API calls, and signs the user out if the server says the token is no longer valid. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const isApi = req.url.startsWith('/api/');
  const outgoing = token && isApi ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(outgoing).pipe(
    catchError((err: HttpErrorResponse) => {
      // Auth endpoints return 401 for wrong passwords or codes; that is not an expired session.
      if (err.status === 401 && token && isApi && !req.url.startsWith('/api/auth/')) {
        auth.logout(router.url);
      }
      return throwError(() => err);
    })
  );
};
