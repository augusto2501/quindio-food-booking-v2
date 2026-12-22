import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PRIVACY_POLICY_VERSION, type Role, type UserProfile } from '@qfb/contracts';
import type { Env } from '../../../shared/config/env.js';
import { Clock } from '../../../shared/domain/clock.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { DomainEventPublisher } from '../../../shared/domain/events.js';
import { UnitOfWork } from '../../../shared/database/transaction-context.js';
import { accountLocked, invalidCredentials, invalidSession } from '../domain/errors.js';
import { USER_REGISTERED, type UserRegisteredEvent } from '../domain/events.js';
import {
  AccessTokenIssuer,
  OpaqueTokenGenerator,
  PasswordHasher,
  RefreshTokenStore,
  UserRepository,
} from '../domain/ports.js';
import { User } from '../domain/user.js';

const DAY_MS = 86_400_000;

export interface RegisterCommand {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  role: Extract<Role, 'CUSTOMER' | 'RESTAURANT_OWNER'>;
}

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  /** Opaco; solo viaja en la cookie HttpOnly, nunca en el cuerpo de la respuesta. */
  refreshToken: string;
  refreshExpiresAt: Date;
  user: UserProfile;
}

/**
 * Casos de uso de autenticación. Depende solo de puertos: no sabe de HTTP,
 * cookies, Drizzle ni jose (inversión de dependencias).
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly idleDays: number;
  private readonly absoluteDays: number;
  /** Hash de una contraseña cualquiera, para igualar el tiempo de respuesta cuando el correo no existe. */
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly accessTokens: AccessTokenIssuer,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly opaqueTokens: OpaqueTokenGenerator,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly events: DomainEventPublisher,
    config: ConfigService<Env, true>,
  ) {
    this.idleDays = config.get('REFRESH_TOKEN_IDLE_DAYS', { infer: true });
    this.absoluteDays = config.get('REFRESH_TOKEN_ABSOLUTE_DAYS', { infer: true });
  }

  async register(command: RegisterCommand): Promise<IssuedSession> {
    const now = this.clock.now();
    const user = User.register({
      id: this.ids.next(),
      fullName: command.fullName,
      email: command.email,
      phone: command.phone,
      passwordHash: await this.hasher.hash(command.password),
      role: command.role,
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
      now,
    });
    return this.uow.run(async () => {
      await this.users.insert(user);
      this.events.publishAfterCommit({
        name: USER_REGISTERED,
        occurredAt: now.toISOString(),
        userId: user.id,
      } satisfies UserRegisteredEvent);
      return this.startSession(user, now);
    });
  }

  async login(email: string, password: string): Promise<IssuedSession> {
    const now = this.clock.now();
    const user = await this.users.findByEmail(email);
    if (!user) {
      // Mismo trabajo que con un usuario real: el tiempo no delata si el correo existe.
      await this.hasher.verify(await this.getDummyHash(), password);
      throw invalidCredentials();
    }
    if (user.isLocked(now)) throw accountLocked();

    if (!(await this.hasher.verify(user.passwordHash, password))) {
      const updated = user.recordFailedLogin(now);
      await this.users.update(updated);
      if (updated.isLocked(now)) {
        this.logger.warn({ msg: 'Cuenta bloqueada por intentos fallidos', userId: user.id });
      }
      throw invalidCredentials();
    }
    return this.uow.run(async () => {
      const current = user.recordSuccessfulLogin(now);
      if (current !== user) await this.users.update(current);
      return this.startSession(current, now);
    });
  }

  /**
   * Rotación del refresh token con detección de reutilización (OAuth 2.0
   * Security BCP §4.14): cada token sirve una sola vez. Si llega uno ya
   * usado, alguien lo copió: se cierran TODAS las sesiones del usuario
   * (refresh tokens y, con la versión de sesión, también los access tokens
   * ya emitidos), así el atacante no conserva ni los 10 minutos del último
   * access token. Ambos deben volver a iniciar sesión.
   */
  async refresh(refreshToken: string): Promise<IssuedSession> {
    const now = this.clock.now();
    const stored = await this.refreshTokens.findByHash(this.opaqueTokens.hash(refreshToken));
    if (!stored || stored.revokedAt) throw invalidSession();

    if (stored.usedAt) {
      await this.logoutEverywhere(stored.userId);
      this.logger.warn({ msg: 'Reutilización de refresh token: se cierran todas las sesiones', userId: stored.userId });
      throw invalidSession();
    }
    if (stored.expiresAt <= now || stored.familyExpiresAt <= now) throw invalidSession();

    const user = await this.users.findById(stored.userId);
    if (!user) throw invalidSession();

    return this.uow.run(async () => {
      if (!(await this.refreshTokens.markUsed(stored.id, now))) {
        // Otra petición lo usó un instante antes: se trata como reutilización.
        await this.refreshTokens.revokeFamily(stored.familyId, now);
        throw invalidSession();
      }
      return this.issue(user, now, stored.familyId, stored.familyExpiresAt);
    });
  }

  /** Cierra la sesión de este dispositivo: revoca la familia del refresh token. */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const stored = await this.refreshTokens.findByHash(this.opaqueTokens.hash(refreshToken));
    if (stored) await this.refreshTokens.revokeFamily(stored.familyId, this.clock.now());
  }

  /** Cierra todas las sesiones: revoca los refresh tokens y deja inválidos los access tokens emitidos. */
  async logoutEverywhere(userId: string): Promise<void> {
    const now = this.clock.now();
    await this.uow.run(async () => {
      const user = await this.users.findById(userId);
      if (!user) return;
      await this.users.update(user.revokeAllSessions(now));
      await this.refreshTokens.revokeAllForUser(userId, now);
    });
  }

  async profile(userId: string): Promise<UserProfile> {
    const user = await this.users.findById(userId);
    if (!user) throw invalidSession();
    return toProfile(user);
  }

  private startSession(user: User, now: Date): Promise<IssuedSession> {
    const familyExpiresAt = new Date(now.getTime() + this.absoluteDays * DAY_MS);
    return this.issue(user, now, this.ids.next(), familyExpiresAt);
  }

  private async issue(user: User, now: Date, familyId: string, familyExpiresAt: Date): Promise<IssuedSession> {
    const { token, hash } = this.opaqueTokens.generate();
    const idleExpiry = new Date(now.getTime() + this.idleDays * DAY_MS);
    const expiresAt = idleExpiry < familyExpiresAt ? idleExpiry : familyExpiresAt;
    await this.refreshTokens.insert({
      id: this.ids.next(),
      userId: user.id,
      familyId,
      tokenHash: hash,
      expiresAt,
      familyExpiresAt,
      usedAt: null,
      revokedAt: null,
    });
    const access = await this.accessTokens.issue({
      sub: user.id,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });
    return {
      accessToken: access.token,
      expiresIn: access.expiresIn,
      refreshToken: token,
      refreshExpiresAt: expiresAt,
      user: toProfile(user),
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash('contraseña-de-relleno-para-igualar-tiempos');
    return this.dummyHash;
  }
}

export function toProfile(user: User): UserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
