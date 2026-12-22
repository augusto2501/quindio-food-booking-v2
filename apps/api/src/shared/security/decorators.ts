import { createParamDecorator, SetMetadata, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { Role } from '@qfb/contracts';
import type { Request } from 'express';
import type { AuthenticatedUser } from './authenticated-user.js';

export const IS_PUBLIC = 'qfb:isPublic';
export const ROLES = 'qfb:roles';

/**
 * Seguro por defecto: toda ruta exige sesión salvo que se marque `@Public()`.
 * Olvidar un decorador deja la ruta cerrada, no abierta.
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Restringe la ruta a ciertos roles (además de exigir sesión). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export interface RequestWithUser extends Request {
  user?: AuthenticatedUser;
}

/** El usuario autenticado. Falla si se usa en una ruta pública. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthenticatedUser => {
  const user = ctx.switchToHttp().getRequest<RequestWithUser>().user;
  if (!user) throw new UnauthorizedException();
  return user;
});
