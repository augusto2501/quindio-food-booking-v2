import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SessionResponse } from '@qfb/contracts';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthStore } from './auth.store';

const session = (token: string): SessionResponse => ({
  accessToken: token,
  expiresIn: 600,
  user: { id: 'u1', fullName: 'Ana Pérez', email: 'ana@e.co', phone: '3105551234', role: 'CUSTOMER', createdAt: '2026-12-01T00:00:00Z' },
});

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let store: AuthStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AuthStore);
    store.setSession(session('token-viejo'));
  });

  it('envía el token solo a nuestra API', () => {
    void firstValueFrom(http.get('/api/reservations/mine'));
    void firstValueFrom(http.get('https://otro-dominio.co/datos'));
    expect(backend.expectOne('/api/reservations/mine').request.headers.get('Authorization')).toBe('Bearer token-viejo');
    expect(backend.expectOne('https://otro-dominio.co/datos').request.headers.has('Authorization')).toBe(false);
  });

  it('con 401 renueva la sesión UNA vez aunque fallen varias peticiones a la vez, y las repite', async () => {
    const a = firstValueFrom(http.get<string>('/api/a'));
    const b = firstValueFrom(http.get<string>('/api/b'));
    backend.expectOne('/api/a').flush(null, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/b').flush(null, { status: 401, statusText: 'Unauthorized' });

    const refresh = backend.match('/api/auth/refresh');
    expect(refresh).toHaveLength(1);
    expect(refresh[0]!.request.headers.get('X-QFB-CSRF')).toBe('1');
    refresh[0]!.flush(session('token-nuevo'));

    const retryA = backend.expectOne('/api/a');
    const retryB = backend.expectOne('/api/b');
    expect(retryA.request.headers.get('Authorization')).toBe('Bearer token-nuevo');
    retryA.flush('ok-a');
    retryB.flush('ok-b');
    await expect(a).resolves.toBe('ok-a');
    await expect(b).resolves.toBe('ok-b');
  });

  it('si la renovación falla, cierra la sesión local y propaga el error', async () => {
    const request = firstValueFrom(http.get('/api/a'));
    backend.expectOne('/api/a').flush(null, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(request).rejects.toMatchObject({ status: 401 });
    expect(store.isAuthenticated()).toBe(false);
    expect(store.accessToken()).toBeNull();
  });
});
