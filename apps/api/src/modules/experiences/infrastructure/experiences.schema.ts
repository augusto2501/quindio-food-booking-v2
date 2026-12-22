import { sql } from 'drizzle-orm';
import { check, index, integer, pgSchema, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { EXPERIENCE_BOOKING_STATUSES, EXPERIENCE_KINDS, EXPERIENCE_STATUSES } from '@qfb/contracts';

export const experiencesSchema = pgSchema('experiences');

export const experienceKindEnum = experiencesSchema.enum('experience_kind', EXPERIENCE_KINDS);
export const experienceStatusEnum = experiencesSchema.enum('experience_status', EXPERIENCE_STATUSES);
export const bookingStatusEnum = experiencesSchema.enum('booking_status', EXPERIENCE_BOOKING_STATUSES);

/**
 * `seats_taken <= capacity` lo garantiza la base: aunque dos personas tomen
 * el último cupo en el mismo instante, nunca se vende de más.
 */
export const experiences = experiencesSchema.table(
  'experiences',
  {
    id: uuid('id').primaryKey(),
    restaurantId: uuid('restaurant_id').notNull(),
    title: text('title').notNull(),
    kind: experienceKindEnum('kind').notNull(),
    description: text('description').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    durationMinutes: smallint('duration_minutes').notNull(),
    capacity: smallint('capacity').notNull(),
    seatsTaken: smallint('seats_taken').notNull().default(0),
    priceCop: integer('price_cop').notNull(),
    photo: text('photo'),
    status: experienceStatusEnum('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('experiences_upcoming_idx').on(t.status, t.startsAt),
    index('experiences_restaurant_idx').on(t.restaurantId, t.startsAt),
    check('experiences_capacity', sql`${t.capacity} between 2 and 60`),
    check('experiences_seats', sql`${t.seatsTaken} between 0 and ${t.capacity}`),
    check('experiences_duration', sql`${t.durationMinutes} between 30 and 480 and ${t.durationMinutes} % 15 = 0`),
    check('experiences_price', sql`${t.priceCop} between 0 and 2000000 and ${t.priceCop} % 100 = 0`),
    check('experiences_title_length', sql`char_length(${t.title}) between 5 and 90`),
    check('experiences_description_length', sql`char_length(${t.description}) between 30 and 1200`),
    check('experiences_photo_format', sql`${t.photo} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

/** Una inscripción activa por persona y experiencia (índice único parcial). */
export const bookings = experiencesSchema.table(
  'bookings',
  {
    id: uuid('id').primaryKey(),
    code: text('code').notNull(),
    experienceId: uuid('experience_id')
      .notNull()
      .references(() => experiences.id, { onDelete: 'restrict' }),
    customerId: uuid('customer_id').notNull(),
    seats: smallint('seats').notNull(),
    unitPriceCop: integer('unit_price_cop').notNull(),
    status: bookingStatusEnum('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('bookings_code_unique').on(t.code),
    uniqueIndex('bookings_one_active_per_customer').on(t.experienceId, t.customerId).where(sql`${t.status} = 'CONFIRMED'`),
    index('bookings_customer_idx').on(t.customerId, t.createdAt),
    check('bookings_seats', sql`${t.seats} between 1 and 6`),
    check('bookings_unit_price', sql`${t.unitPriceCop} >= 0`),
    check('bookings_code_format', sql`${t.code} ~ '^EXP-[A-HJ-NP-Z2-9]{6}$'`),
    check('bookings_cancel_consistency', sql`(${t.status} = 'CANCELLED') = (${t.cancelledAt} is not null)`),
  ],
);
