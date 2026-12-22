import { Injectable } from '@nestjs/common';
import type { Page } from '@qfb/contracts';
import { count, desc, eq } from 'drizzle-orm';
import { PG_UNIQUE_VIOLATION, pgErrorCode } from '../../../shared/database/pg-errors.js';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { ReviewRepository } from '../domain/ports.js';
import { alreadyReviewed, Review } from '../domain/review.js';
import { reviews } from './reviews.schema.js';

@Injectable()
export class DrizzleReviewRepository extends ReviewRepository {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async insert(review: Review): Promise<void> {
    try {
      await this.tx.db.insert(reviews).values({ ...review.snapshot() });
    } catch (error: unknown) {
      if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) throw alreadyReviewed();
      throw error;
    }
  }

  async update(review: Review): Promise<void> {
    const s = review.snapshot();
    // Solo cambia la respuesta: el texto y la calificación del cliente son inmutables.
    await this.tx.db.update(reviews).set({ reply: s.reply, repliedAt: s.repliedAt }).where(eq(reviews.id, s.id));
  }

  async findById(id: string): Promise<Review | null> {
    const [row] = await this.tx.db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
    return row ? Review.restore(row) : null;
  }

  async listByRestaurant(restaurantId: string, page: number, pageSize: number): Promise<Page<Review>> {
    const where = eq(reviews.restaurantId, restaurantId);
    const [rows, totals] = await Promise.all([
      this.tx.db
        .select()
        .from(reviews)
        .where(where)
        .orderBy(desc(reviews.createdAt), desc(reviews.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.tx.db.select({ total: count() }).from(reviews).where(where),
    ]);
    return { items: rows.map((r) => Review.restore(r)), page, pageSize, total: totals[0]?.total ?? 0 };
  }

  async distribution(restaurantId: string): Promise<[number, number, number, number, number]> {
    const rows = await this.tx.db
      .select({ rating: reviews.rating, total: count() })
      .from(reviews)
      .where(eq(reviews.restaurantId, restaurantId))
      .groupBy(reviews.rating);
    const byRating = new Map(rows.map((r) => [r.rating, r.total]));
    return [5, 4, 3, 2, 1].map((stars) => byRating.get(stars) ?? 0) as [number, number, number, number, number];
  }

  async listByCustomer(customerId: string): Promise<Review[]> {
    const rows = await this.tx.db
      .select()
      .from(reviews)
      .where(eq(reviews.customerId, customerId))
      .orderBy(desc(reviews.createdAt));
    return rows.map((r) => Review.restore(r));
  }
}
