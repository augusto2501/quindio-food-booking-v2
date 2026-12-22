import { ForbiddenException, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const CSRF_HEADER = 'x-qfb-csrf';

/**
 * Defensa en profundidad para las rutas que usan la cookie de sesión. Además
 * de SameSite=Strict, exige una cabecera propia: un formulario de otro sitio
 * no puede enviarla, y un fetch de otro origen necesitaría pasar CORS.
 */
@Injectable()
export class CsrfHeaderGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (request.headers[CSRF_HEADER] !== '1') {
      throw new ForbiddenException('Solicitud no permitida');
    }
    return true;
  }
}
