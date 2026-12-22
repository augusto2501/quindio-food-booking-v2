import { sql } from 'drizzle-orm';
import { check, index, pgSchema, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export const notificationsSchema = pgSchema('notifications');

export const deliveryStatusEnum = notificationsSchema.enum('delivery_status', ['SENT', 'FAILED']);

export const deliveries = notificationsSchema.table(
  'deliveries',
  {
    id: uuid('id').primaryKey(),
    idempotencyKey: text('idempotency_key').notNull(),
    template: text('template').notNull(),
    recipientId: uuid('recipient_id').notNull(),
    status: deliveryStatusEnum('status').notNull(),
    attempts: smallint('attempts').notNull(),
    error: text('error'),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('deliveries_idempotency_unique').on(t.idempotencyKey),
    index('deliveries_recipient_idx').on(t.recipientId, t.at),
    check('deliveries_attempts', sql`${t.attempts} between 1 and 10`),
  ],
);
