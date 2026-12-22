import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import type { Env } from '../../shared/config/env.js';
import { AuthService } from './application/auth.service.js';
import { IdentityFacade } from './application/identity.facade.js';
import {
  AccessTokenIssuer,
  AccessTokenVerifier,
  OpaqueTokenGenerator,
  PasswordHasher,
  RefreshTokenStore,
  UserRepository,
} from './domain/ports.js';
import { AccessTokenGuard } from './infrastructure/access-token.guard.js';
import { AdminSeeder } from './infrastructure/admin-seeder.js';
import { Argon2PasswordHasher } from './infrastructure/argon2-password-hasher.js';
import { DrizzleRefreshTokenStore } from './infrastructure/drizzle-refresh-token.store.js';
import { DrizzleUserRepository } from './infrastructure/drizzle-user.repository.js';
import { JoseAccessTokens } from './infrastructure/jose-access-tokens.js';
import { RandomOpaqueTokenGenerator } from './infrastructure/opaque-token.generator.js';
import { AuthController } from './presentation/auth.controller.js';
import { CsrfHeaderGuard } from './presentation/csrf-header.guard.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    IdentityFacade,
    AdminSeeder,
    CsrfHeaderGuard,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: RefreshTokenStore, useClass: DrizzleRefreshTokenStore },
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    { provide: OpaqueTokenGenerator, useClass: RandomOpaqueTokenGenerator },
    {
      provide: JoseAccessTokens,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new JoseAccessTokens({
          privateKeyPem: config.get('JWT_PRIVATE_KEY', { infer: true }),
          publicKeyPem: config.get('JWT_PUBLIC_KEY', { infer: true }),
          keyId: config.get('JWT_KEY_ID', { infer: true }),
          issuer: config.get('JWT_ISSUER', { infer: true }),
          audience: config.get('JWT_AUDIENCE', { infer: true }),
          ttlSeconds: config.get('ACCESS_TOKEN_TTL_SECONDS', { infer: true }),
        }),
    },
    { provide: AccessTokenIssuer, useExisting: JoseAccessTokens },
    { provide: AccessTokenVerifier, useExisting: JoseAccessTokens },
    // Seguro por defecto: el guard aplica a toda la API.
    { provide: APP_GUARD, useClass: AccessTokenGuard },
  ],
  exports: [IdentityFacade],
})
export class IdentityModule {}
