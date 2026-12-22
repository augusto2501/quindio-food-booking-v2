import { computed, Injectable, signal } from '@angular/core';
import type { Role, SessionResponse, UserProfile } from '@qfb/contracts';

/**
 * Estado de la sesión. El access token vive SOLO en memoria (nunca en
 * localStorage ni sessionStorage, donde un XSS lo leería). Al recargar la
 * página se recupera con la cookie HttpOnly del refresh token.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly token = signal<string | null>(null);
  private readonly profile = signal<UserProfile | null>(null);

  readonly user = this.profile.asReadonly();
  readonly isAuthenticated = computed(() => this.profile() !== null);
  readonly role = computed<Role | null>(() => this.profile()?.role ?? null);
  readonly firstName = computed(() => this.profile()?.fullName.split(' ')[0] ?? '');

  accessToken(): string | null {
    return this.token();
  }

  setSession(session: SessionResponse): void {
    this.token.set(session.accessToken);
    this.profile.set(session.user);
  }

  clear(): void {
    this.token.set(null);
    this.profile.set(null);
  }

  hasRole(...roles: Role[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }
}
