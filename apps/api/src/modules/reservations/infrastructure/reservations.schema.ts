import { sql } from 'drizzle-orm';
import { check, index, pgSchema, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { RESERVATION_STATUSES, ROLES } from '@qfb/contracts';

export const reservationsSchema = pgSchema('reservations');

export const reservationStatusEnum = reservationsSchema.enum('reservation_status', RESERVATION_STATUSES);
export const actorRoleEnum = reservationsSchema.enum('actor_role', ROLES);

/**
 * La restricción que impide dos reservas confirmadas de la misma mesa en
 * horarios que se cruzan (EXCLUDE USING gist) no la modela Drizzle: está en la
 * migración 0001_reservations_no_overlap.sql.
 *
 * `restaurant_name` y `table_label` se guardan como estaban al reservar: el
 * historial no cambia si el restaurante renombra algo después.
 */
export const reservations = reservationsSchema.table(
  'reservations',
  {
    id: uuid('id').primaryKey(),
    code: text('code').notNull(),
    restaurantId: uuid('restaurant_id').notNull(),
    restaurantName: text('restaurant_name').notNull(),
    tableId: uuid('table_id').notNull(),
    tableLabel: text('table_label').notNull(),
    customerId: uuid('customer_id').notNull(),
    partySize: smallint('party_size').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: reservationStatusEnum('status').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('reservations_code_unique').on(t.code),
    index('reservations_customer_idx').on(t.customerId, t.startsAt),
    index('reservations_restaurant_day_idx').on(t.restaurantId, t.startsAt),
    check('reservations_time_order', sql`${t.endsAt} > ${t.startsAt}`),
    check('reservations_party_size', sql`${t.partySize} between 1 and 20`),
    check('reservations_code_format', sql`${t.code} ~ '^QFB-[A-HJ-NP-Z2-9]{6}$'`),
    check('reservations_notes_length', sql`${t.notes} is null or char_length(${t.notes}) <= 300`),
  ],
);

/** Historial inmutable de estados: quién cambió qué, cuándo y por qué. */
export const reservationHistory = reservationsSchema.table(
  'reservation_history',
  {
    id: uuid('id').primaryKey(),
    reservationId: uuid('reservation_id')
      .notNull()
      .references(() => reservations.id, { onDelete: 'restrict' }),
    status: reservationStatusEnum('status').notNull(),
    actorId: uuid('actor_id').notNull(),
    actorRole: actorRoleEnum('actor_role').notNull(),
    reason: text('reason'),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [index('reservation_history_reservation_idx').on(t.reservationId, t.at)],
);
