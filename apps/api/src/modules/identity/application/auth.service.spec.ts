import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/domain/clock.js';
import { DomainEventPublisher, type DomainEvent } from '../../../shared/domain/events.js';
import { SequentialIdGenerator } from '../../../shared/domain/id-generator.js';
import { InMemoryUnitOfWork } from '../../../shared/database/transaction-context.js';
import { LOCKOUT_POLICY } from '../domain/user.js';
import {
  CountingOpaqueTokens,
  FakeAccessTokens,
  FakeHasher,
  InMemoryRefreshTokens,
  InMemoryUsers,
} from '../testing/fakes.js';
import { AuthService, type RegisterCommand } from './auth.service.js';

class RecordingEvents extends DomainEventPublisher {
  readonly published: DomainEvent[] = [];
  publishAfterCommit<E extends DomainEvent>(event: E) { this.published.push(event); }
}

const DAY = 86_400_000;
const config = new ConfigService({ REFRESH_TOKEN_IDLE_DAYS: 7, REFRESH_TOKEN_ABSOLUTE_DAYS: 30 });
const ana: RegisterCommand = {
  fullName: 'Ana Gómez',
  email: 'ana@ejemplo.com',
  password: 'cafe del quindio 2026',
  phone: '3105551234',
  role: 'CUSTOMER',
};

describe('AuthService', () => {
  let users: InMemoryUsers;
  let refresh: InMemoryRefreshTokens;
  let clock: FixedClock;
  let events: RecordingEvents;
  let auth: AuthService;

  beforeEach(() => {
    users = new InMemoryUsers();
    refresh = new InMemoryRefreshTokens();
    clock = new FixedClock(new Date('2026-12-21T15:00:00Z'));
    events = new RecordingEvents();
    auth = new AuthService(
      users,
      new FakeHasher(),
      new FakeAccessTokens(),
      refresh,
      new CountingOpaqueTokens(),
      new SequentialIdGenerator(),
      clock,
      new InMemoryUnitOfWork(),
      events,
      config as never,
    );
  });

  describe('registro', () => {
    it('crea la cuenta con la contraseña hasheada, la política aceptada y emite el evento', async () => {
      const session = await auth.register(ana);
      const user = await users.findByEmail('ana@ejemplo.com');
      expect(user?.passwordHash).toBe('hashed:cafe del quindio 2026');
      expect(user?.snapshot().privacyAcceptedAt).toEqual(clock.now());
      expect(session.user.role).toBe('CUSTOMER');
      expect(events.published.map((e) => e.name)).toEqual(['identity.user-registered']);
    });

    it('no permite dos cuentas con el mismo correo', async () => {
      await auth.register(ana);
      await expect(auth.register(ana)).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED' });
    });
  });

  describe('inicio de sesión', () => {
    beforeEach(() => auth.register(ana));

    it('responde igual si el correo no existe o la contraseña es incorrecta', async () => {
      await expect(auth.login('nadie@ejemplo.com', 'x')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      await expect(auth.login(ana.email, 'otra contraseña 1')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    });

    it(`bloquea la cuenta tras ${LOCKOUT_POLICY.maxFailedAttempts} intentos fallidos, aun con la contraseña correcta`, async () => {
      for (let i = 0; i < LOCKOUT_POLICY.maxFailedAttempts; i++) {
        await expect(auth.login(ana.email, 'mala 123456789')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      }
      await expect(auth.login(ana.email, ana.password)).rejects.toMatchObject({ code: 'ACCOUNT_LOCKED' });

      clock.advance(LOCKOUT_POLICY.lockMinutes * 60_000 + 1);
      await expect(auth.login(ana.email, ana.password)).resolves.toMatchObject({ user: { email: ana.email } });
    });
  });

  describe('rotación del refresh token', () => {
    it('cada uso entrega un token nuevo y el anterior deja de servir', async () => {
      const first = await auth.register(ana);
      const second = await auth.refresh(first.refreshToken);
      expect(second.refreshToken).not.toBe(first.refreshToken);
      await expect(auth.refresh(second.refreshToken)).resolves.toBeDefined();
    });

    it('si alguien reutiliza un token ya usado, revoca toda la familia (robo detectado)', async () => {
      const first = await auth.register(ana);
      const second = await auth.refresh(first.refreshToken);

      await expect(auth.refresh(first.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
      // El token legítimo más reciente también quedó revocado.
      await expect(auth.refresh(second.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    });

    it('al detectar el robo invalida también los access tokens ya emitidos', async () => {
      const first = await auth.register(ana);
      const before = (await users.findByEmail(ana.email))!.sessionVersion;
      await auth.refresh(first.refreshToken);

      await expect(auth.refresh(first.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
      // El guard compara esta versión con el claim `sv` del token: todos quedan inválidos.
      expect((await users.findByEmail(ana.email))!.sessionVersion).toBe(before + 1);
    });

    it('vence por inactividad', async () => {
      const session = await auth.register(ana);
      clock.advance(7 * DAY + 1);
      await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    });

    it('vence por tiempo absoluto aunque se use todos los días', async () => {
      let session = await auth.register(ana);
      for (let day = 0; day < 29; day++) {
        clock.advance(DAY);
        session = await auth.refresh(session.refreshToken);
      }
      clock.advance(DAY + 1);
      await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    });

    it('rechaza tokens que nunca existieron', async () => {
      await expect(auth.refresh('inventado')).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    });
  });

  describe('cierre de sesión', () => {
    it('logout revoca la familia de este dispositivo', async () => {
      const session = await auth.register(ana);
      await auth.logout(session.refreshToken);
      await expect(auth.refresh(session.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    });

    it('cerrar todas las sesiones revoca los refresh tokens y sube la versión de sesión', async () => {
      const phone = await auth.register(ana);
      const laptop = await auth.login(ana.email, ana.password);
      const before = (await users.findByEmail(ana.email))!.sessionVersion;

      await auth.logoutEverywhere(phone.user.id);

      expect((await users.findByEmail(ana.email))!.sessionVersion).toBe(before + 1);
      await expect(auth.refresh(phone.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
      await expect(auth.refresh(laptop.refreshToken)).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    });
  });
});
