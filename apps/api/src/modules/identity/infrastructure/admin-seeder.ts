import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PRIVACY_POLICY_VERSION } from '@qfb/contracts';
import type { Env } from '../../../shared/config/env.js';
import { Clock } from '../../../shared/domain/clock.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { PasswordHasher, UserRepository } from '../domain/ports.js';
import { User } from '../domain/user.js';

/** Crea el administrador inicial (ADMIN_EMAIL / ADMIN_PASSWORD) si aún no existe. */
@Injectable()
export class AdminSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSeeder.name);

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = this.config.get('ADMIN_EMAIL', { infer: true })?.toLowerCase();
    const password = this.config.get('ADMIN_PASSWORD', { infer: true });
    if (!email || !password) return;
    if (await this.users.findByEmail(email)) return;

    await this.users.insert(
      User.register({
        id: this.ids.next(),
        fullName: 'Administración Quindío Food Booking',
        email,
        phone: '3000000000',
        passwordHash: await this.hasher.hash(password),
        role: 'ADMIN',
        privacyPolicyVersion: PRIVACY_POLICY_VERSION,
        now: this.clock.now(),
      }),
    );
    this.logger.log('Administrador inicial creado');
  }
}
