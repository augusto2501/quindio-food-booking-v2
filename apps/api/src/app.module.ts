import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TerminusModule } from '@nestjs/terminus';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { ExperiencesModule } from './modules/experiences/index.js';
import { IdentityModule } from './modules/identity/index.js';
import { NotificationsModule } from './modules/notifications/index.js';
import { ReservationsModule } from './modules/reservations/index.js';
import { RestaurantsModule } from './modules/restaurants/index.js';
import { ReviewsModule } from './modules/reviews/index.js';
import { validateEnv } from './shared/config/env.js';
import { CoreModule } from './shared/core.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { HealthController } from './shared/health/health.controller.js';
import { ProblemDetailsFilter } from './shared/http/problem-details.filter.js';

/**
 * Raíz de composición del monolito modular: une el núcleo compartido con los
 * cuatro módulos de negocio. Cada módulo es autónomo (su esquema de base de
 * datos, sus capas) y solo se comunica por fachadas públicas o eventos.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        genReqId: (req) => {
          const incoming = req.headers['x-request-id'];
          return typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
        },
        // Nunca a los logs: tokens, cookies ni contraseñas.
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
            '*.password',
            '*.accessToken',
            '*.refreshToken',
          ],
          censor: '[oculto]',
        },
        transport: process.env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
      },
    }),
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }] }),
    EventEmitterModule.forRoot({ wildcard: false, ignoreErrors: false }),
    TerminusModule,
    CoreModule,
    DatabaseModule,
    IdentityModule,
    RestaurantsModule,
    ReservationsModule,
    ReviewsModule,
    ExperiencesModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class AppModule {}
