import { Controller, Get, Inject } from '@nestjs/common';
import { HealthCheck, HealthCheckService, type HealthCheckResult } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import { SkipThrottle } from '@nestjs/throttler';
import { DATABASE, type Database } from '../database/database.tokens.js';
import { Public } from '../security/decorators.js';

/** Vida (el proceso responde) y disponibilidad (llega a la base de datos). */
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  ready(): Promise<HealthCheckResult> {
    return this.health.check([
      async () => {
        await this.db.execute(sql`select 1`);
        return { database: { status: 'up' } };
      },
    ]);
  }
}
