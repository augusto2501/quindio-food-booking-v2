import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import type { Role } from '@qfb/contracts';
import { AuthStore } from './auth.store';

/** Exige sesión; si no hay, lleva al ingreso y vuelve después a donde iba. */
export const authGuard: CanActivateFn = (_route, state) => {
  const store = inject(AuthStore);
  if (store.isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/ingresar'], { queryParams: { volver: state.url } });
};

/** Exige uno de los roles. La API lo verifica de nuevo: esto solo mejora la experiencia. */
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  (_route, state) => {
    const store = inject(AuthStore);
    const router = inject(Router);
    if (!store.isAuthenticated()) return router.createUrlTree(['/ingresar'], { queryParams: { volver: state.url } });
    return store.hasRole(...roles) ? true : router.createUrlTree(['/']);
  };

/** Solo visitantes sin sesión (ingreso y registro). */
export const guestGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;
};

/** Solo acepta rutas internas como destino de regreso (evita redirecciones abiertas). */
export function safeReturnUrl(value: string | null | undefined): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}
