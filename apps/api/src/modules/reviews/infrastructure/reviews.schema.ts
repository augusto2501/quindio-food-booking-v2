import { sql } from 'drizzle-orm';
import { check, index, pgSchema, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export const reviewsSchema = pgSchema('reviews');

/**
 * Reseñas verificadas. `reservation_id` es único: una reseña por visita.
 * Los ids de otros módulos (reserva, restaurante, cliente) no llevan llave
 * foránea entre esquemas: cada módulo es dueño de sus tablas.
 */
export const reviews = reviewsSchema.table(
  'reviews',
  {
    id: uuid('id').primaryKey(),
    reservationId: uuid('reservation_id').notNull(),
    restaurantId: uuid('restaurant_id').notNull(),
    restaurantName: text('restaurant_name').notNull(),
    customerId: uuid('customer_id').notNull(),
    authorName: text('author_name').notNull(),
    rating: smallint('rating').notNull(),
    comment: text('comment').notNull(),
    visitedAt: timestamp('visited_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    reply: text('reply'),
    repliedAt: timestamp('replied_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('reviews_reservation_unique').on(t.reservationId),
    index('reviews_restaurant_idx').on(t.restaurantId, t.createdAt),
    index('reviews_customer_idx').on(t.customerId, t.createdAt),
    check('reviews_rating', sql`${t.rating} between 1 and 5`),
    check('reviews_comment_length', sql`char_length(${t.comment}) between 10 and 800`),
    check('reviews_reply_length', sql`${t.reply} is null or char_length(${t.reply}) between 2 and 600`),
    check('reviews_reply_consistency', sql`(${t.reply} is null) = (${t.repliedAt} is null)`),
    check('reviews_visit_before_review', sql`${t.visitedAt} <= ${t.createdAt}`),
  ],
);
