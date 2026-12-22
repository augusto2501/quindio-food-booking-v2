import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { IS_PUBLIC, ROLES } from '../../../shared/security/decorators.js';
import { User } from '../domain/user.js';
import { FakeAccessTokens, InMemoryUsers } from '../testing/fakes.js';
import { AccessTokenGuard } from './access-token.guard.js';

const USER_ID = '7f1c2a4e-1b2c-4d5e-8f90-123456789abc';

function contextFor(request: Record<string, unknown>, metadata: Record<string, unknown> = {}) {
  const handler = () => undefined;
  for (const [key, value] of Object.entries(metadata)) Reflect.defineMetadata(key, value, handler);
  return {
    request,
    context: {
      getHandler: () => handler,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext,
  };
}

describe('AccessTokenGuard', () => {
  let users: InMemoryUsers;
  let tokens: FakeAccessTokens;
  let guard: AccessTokenGuard;

  const bearer = async (sessionVersion = 1, role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') =>
    `Bearer aGVhZGVy.cGF5bG9hZA.${Buffer.from((await tokens.issue({ sub: USER_ID, role, sessionVersion })).token).toString('base64url')}`;

  beforeEach(async () => {
    users = new InMemoryUsers();
    tokens = new FakeAccessTokens();
    // El fake verifica el tercer segmento: así probamos que el guard extrae bien el Bearer.
    tokens.verify = async (token: string) => JSON.parse(Buffer.from(token.split('.')[2]!, 'base64url').toString().slice(3));
    guard = new AccessTokenGuard(new Reflector(), tokens, users);
    await users.insert(
      User.register({
        id: USER_ID,
        fullName: 'Ana Gómez',
        email: 'ana@ejemplo.com',
        phone: '3105551234',
        passwordHash: 'h',
        role: 'CUSTOMER',
        privacyPolicyVersion: '2026-12',
        now: new Date(),
      }),
    );
  });

  it('deja pasar las rutas públicas sin token', async () => {
    const { context } = contextFor({ headers: {} }, { [IS_PUBLIC]: true });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('exige sesión por defecto (seguro por defecto)', async () => {
    const { context } = contextFor({ headers: {} });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('ignora tokens enviados por la URL', async () => {
    const { context } = contextFor({ headers: {}, query: { access_token: await bearer() } });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('acepta un token válido y deja el usuario en la petición', async () => {
    const { context, request } = contextFor({ headers: { authorization: await bearer() } });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: USER_ID, role: 'CUSTOMER' });
  });

  it('rechaza de inmediato un token emitido antes de cerrar todas las sesiones', async () => {
    const authorization = await bearer(1);
    const user = (await users.findById(USER_ID))!;
    await users.update(user.revokeAllSessions(new Date()));
    const { context } = contextFor({ headers: { authorization } });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza un token cuyo rol ya no coincide con el del usuario', async () => {
    const { context } = contextFor({ headers: { authorization: await bearer(1, 'ADMIN') } });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('devuelve 403 si el rol no tiene permiso para la ruta', async () => {
    const { context } = contextFor({ headers: { authorization: await bearer() } }, { [ROLES]: ['ADMIN'] });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rechaza cabeceras mal formadas', async () => {
    for (const authorization of ['Basic abc', 'Bearer', 'Bearer a.b', 'bearer a.b.c']) {
      const { context } = contextFor({ headers: { authorization } });
      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });
});
