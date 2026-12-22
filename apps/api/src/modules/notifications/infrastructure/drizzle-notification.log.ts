import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { NotificationLog } from '../domain/ports.js';
import { deliveries } from './notifications.schema.js';

@Injectable()
export class DrizzleNotificationLog extends NotificationLog {
  constructor(
    private readonly tx: TransactionContext,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  async alreadySent(idempotencyKey: string): Promise<boolean> {
    const [row] = await this.tx.db
      .select({ id: deliveries.id })
      .from(deliveries)
      .where(and(eq(deliveries.idempotencyKey, idempotencyKey), eq(deliveries.status, 'SENT')))
      .limit(1);
    return row !== undefined;
  }

  async record(entry: Parameters<NotificationLog['record']>[0]): Promise<void> {
    await this.tx.db
      .insert(deliveries)
      .values({ id: this.ids.next(), ...entry })
      .onConflictDoUpdate({
        target: deliveries.idempotencyKey,
        set: { status: entry.status, attempts: entry.attempts, error: entry.error, at: entry.at },
      });
  }
}
