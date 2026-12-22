import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import type { Env } from '../config/env.js';
import { withPassword } from './connection-url.js';
import { DATABASE, PG_POOL } from './database.tokens.js';
import { TransactionContext, UnitOfWork } from './transaction-context.js';

/**
 * Una sola base PostgreSQL con un esquema por módulo (identity, restaurants,
 * reservations, notifications). La API entra con un usuario que solo puede
 * leer y escribir datos: las migraciones corren aparte con el usuario dueño.
 */
@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new pg.Pool({
          connectionString: withPassword(
            config.get('DATABASE_URL', { infer: true }),
            config.get('DATABASE_PASSWORD', { infer: true }),
          ),
          max: config.get('DATABASE_POOL_SIZE', { infer: true }),
          // Ninguna consulta se queda colgada más de 10 s.
          statement_timeout: 10_000,
          application_name: 'qfb-api',
        }),
    },
    { provide: DATABASE, inject: [PG_POOL], useFactory: (pool: pg.Pool) => drizzle(pool) },
    TransactionContext,
    { provide: UnitOfWork, useExisting: TransactionContext },
  ],
  exports: [DATABASE, PG_POOL, TransactionContext, UnitOfWork],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
