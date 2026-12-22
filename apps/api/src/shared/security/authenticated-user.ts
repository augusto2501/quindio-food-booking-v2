import type { Role } from '@qfb/contracts';

/** Lo que la API sabe de quien hace la petición, tras verificar su access token. */
export interface AuthenticatedUser {
  readonly id: string;
  readonly role: Role;
}
