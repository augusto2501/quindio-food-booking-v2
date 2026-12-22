import { Injectable, Logger, UnauthorizedException, ForbiddenException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@qfb/contracts';
import { IS_PUBLIC, ROLES, type RequestWithUser } from '../../../shared/security/decorators.js';
import { AccessTokenVerifier, UserRepository } from '../domain/ports.js';

/** Solo `Authorization: Bearer <jwt>`. Nunca por query string (queda en logs e historial). */
const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;

/**
 * Guard global: toda ruta exige un access token válido salvo `@Public()`.
 * Además del JWT, comprueba la versión de sesión del usuario: si cerró todas
 * sus sesiones o cambió su contraseña o rol, los tokens viejos dejan de
 * servir de inmediato, sin esperar a que expiren.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  private readonly logger = new Logger(AccessTokenGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: AccessTokenVerifier,
    private readonly users: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const match = BEARER.exec(request.headers.authorization ?? '');
    if (!match?.[1]) throw new UnauthorizedException('Sesión requerida');

    let claims;
    try {
      claims = await this.verifier.verify(match[1]);
    } catch (error: unknown) {
      // El motivo exacto va al log (depuración), nunca al cliente.
      this.logger.debug({ msg: 'Access token rechazado', reason: error instanceof Error ? error.message : 'desconocido' });
      throw new UnauthorizedException('Sesión inválida o vencida');
    }

    const user = await this.users.findById(claims.sub);
    if (!user || user.sessionVersion !== claims.sessionVersion || user.role !== claims.role) {
      throw new UnauthorizedException('Sesión inválida o vencida');
    }
    request.user = { id: user.id, role: user.role };

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    if (required && !required.includes(user.role)) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    return true;
  }
}
