import { HttpClient, HttpContext, HttpContextToken, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import type { LoginInput, RegisterInput, SessionResponse } from '@qfb/contracts';
import { catchError, finalize, firstValueFrom, map, Observable, of, shareReplay, tap } from 'rxjs';
import { AuthStore } from './auth.store';

/** Marca las peticiones que no deben pasar por el reintento con refresh (evita bucles). */
export const SKIP_AUTH_REFRESH = new HttpContextToken<boolean>(() => false);

/** Cabecera anti-CSRF que exige la API en las rutas que usan la cookie de sesión. */
const CSRF_HEADERS = new HttpHeaders({ 'X-QFB-CSRF': '1' });

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);
  /** Un solo refresh en vuelo: si varias peticiones reciben 401 a la vez, comparten la renovación. */
  private refreshing$: Observable<boolean> | null = null;

  register(input: RegisterInput): Promise<SessionResponse> {
    return firstValueFrom(
      this.http.post<SessionResponse>('/api/auth/register', input).pipe(tap((s) => this.store.setSession(s))),
    );
  }

  login(input: LoginInput): Promise<SessionResponse> {
    return firstValueFrom(
      this.http.post<SessionResponse>('/api/auth/login', input).pipe(tap((s) => this.store.setSession(s))),
    );
  }

  /** Renueva el access token con la cookie HttpOnly. Devuelve false si no hay sesión. */
  refresh(): Observable<boolean> {
    this.refreshing$ ??= this.http
      .post<SessionResponse>('/api/auth/refresh', null, {
        headers: CSRF_HEADERS,
        context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
      })
      .pipe(
        tap((session) => this.store.setSession(session)),
        map(() => true),
        catchError(() => {
          this.store.clear();
          return of(false);
        }),
        finalize(() => (this.refreshing$ = null)),
        shareReplay(1),
      );
    return this.refreshing$;
  }

  /** Al abrir la app: si hay cookie de sesión válida, recupera la sesión en silencio. */
  restoreSession(): Promise<boolean> {
    return firstValueFrom(this.refresh());
  }

  async logout(everywhere = false): Promise<void> {
    const request = everywhere
      ? this.http.post('/api/auth/logout-all', null)
      : this.http.post('/api/auth/logout', null, {
          headers: CSRF_HEADERS,
          context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
        });
    await firstValueFrom(request.pipe(catchError(() => of(null))));
    this.store.clear();
    await this.router.navigateByUrl('/');
  }
}
