import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService, SKIP_AUTH_REFRESH } from './auth.service';
import { AuthStore } from './auth.store';

/** Solo nuestra API recibe el token: nunca se envía a otros dominios. */
const isOwnApi = (url: string) => url.startsWith('/api/');

/**
 * Agrega `Authorization: Bearer` a las peticiones de la API. Si la API responde
 * 401 (token vencido), renueva la sesión una vez y repite la petición.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isOwnApi(request.url)) return next(request);
  const store = inject(AuthStore);
  const auth = inject(AuthService);

  const withToken = () => {
    const token = store.accessToken();
    return token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
  };

  return next(withToken()).pipe(
    catchError((error: unknown) => {
      const canRetry =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !request.context.get(SKIP_AUTH_REFRESH) &&
        store.accessToken() !== null;
      if (!canRetry) return throwError(() => error);
      return auth.refresh().pipe(
        switchMap((renewed) => (renewed ? next(withToken()) : throwError(() => error))),
      );
    }),
  );
};
