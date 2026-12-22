import { Injectable } from '@nestjs/common';
import type { ExperienceKind } from '@qfb/contracts';
import { and, asc, count, desc, eq, gt, sql, type SQL } from 'drizzle-orm';
import { PG_UNIQUE_VIOLATION, pgErrorCode } from '../../../shared/database/pg-errors.js';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { alreadyBooked, Booking } from '../domain/booking.js';
import { Experience } from '../domain/experience.js';
import { BookingRepository, ExperienceRepository } from '../domain/ports.js';
import { bookings, experiences } from './experiences.schema.js';

@Injectable()
export class DrizzleExperienceRepository extends ExperienceRepository {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async findById(id: string): Promise<Experience | null> {
    const [row] = await this.tx.db.select().from(experiences).where(eq(experiences.id, id)).limit(1);
    return row ? Experience.restore(row) : null;
  }

  async listUpcomingPublished(
    from: Date,
    filter: { kind?: ExperienceKind; restaurantId?: string; limit: number },
  ): Promise<Experience[]> {
    const where: SQL[] = [eq(experiences.status, 'PUBLISHED'), gt(experiences.startsAt, from)];
    if (filter.kind) where.push(eq(experiences.kind, filter.kind));
    if (filter.restaurantId) where.push(eq(experiences.restaurantId, filter.restaurantId));
    const rows = await this.tx.db
      .select()
      .from(experiences)
      .where(and(...where))
      .orderBy(asc(experiences.startsAt), asc(experiences.id))
      .limit(filter.limit);
    return rows.map((r) => Experience.restore(r));
  }

  async listByRestaurant(restaurantId: string): Promise<Experience[]> {
    const rows = await this.tx.db
      .select()
      .from(experiences)
      .where(eq(experiences.restaurantId, restaurantId))
      .orderBy(desc(experiences.startsAt));
    return rows.map((r) => Experience.restore(r));
  }

  async insert(experience: Experience): Promise<void> {
    await this.tx.db.insert(experiences).values({ ...experience.snapshot() });
  }

  async update(experience: Experience): Promise<void> {
    const { id, restaurantId, seatsTaken: _seats, createdAt: _createdAt, ...changes } = experience.snapshot();
    await this.tx.db
      .update(experiences)
      .set(changes)
      .where(and(eq(experiences.id, id), eq(experiences.restaurantId, restaurantId)));
  }

  async takeSeats(experienceId: string, seats: number, now: Date): Promise<boolean> {
    const taken = await this.tx.db
      .update(experiences)
      .set({ seatsTaken: sql`${experiences.seatsTaken} + ${seats}` })
      .where(
        and(
          eq(experiences.id, experienceId),
          eq(experiences.status, 'PUBLISHED'),
          gt(experiences.startsAt, now),
          sql`${experiences.seatsTaken} + ${seats} <= ${experiences.capacity}`,
        ),
      )
      .returning({ id: experiences.id });
    return taken.length === 1;
  }

  async releaseSeats(experienceId: string, seats: number): Promise<void> {
    await this.tx.db
      .update(experiences)
      .set({ seatsTaken: sql`greatest(${experiences.seatsTaken} - ${seats}, 0)` })
      .where(eq(experiences.id, experienceId));
  }
}

@Injectable()
export class DrizzleBookingRepository extends BookingRepository {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async insert(booking: Booking): Promise<void> {
    try {
      await this.tx.db.insert(bookings).values({ ...booking.snapshot() });
    } catch (error: unknown) {
      if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) throw alreadyBooked();
      throw error;
    }
  }

  async update(booking: Booking): Promise<void> {
    const s = booking.snapshot();
    await this.tx.db.update(bookings).set({ status: s.status, cancelledAt: s.cancelledAt }).where(eq(bookings.id, s.id));
  }

  async findById(id: string): Promise<Booking | null> {
    const [row] = await this.tx.db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
    return row ? Booking.restore(row) : null;
  }

  async listByCustomer(customerId: string): Promise<Booking[]> {
    const rows = await this.tx.db
      .select()
      .from(bookings)
      .where(eq(bookings.customerId, customerId))
      .orderBy(desc(bookings.createdAt));
    return rows.map((r) => Booking.restore(r));
  }

  async listByExperience(experienceId: string): Promise<Booking[]> {
    const rows = await this.tx.db
      .select()
      .from(bookings)
      .where(eq(bookings.experienceId, experienceId))
      .orderBy(asc(bookings.createdAt));
    return rows.map((r) => Booking.restore(r));
  }

  async countUpcomingByCustomer(customerId: string, now: Date): Promise<number> {
    const [row] = await this.tx.db
      .select({ total: count() })
      .from(bookings)
      .innerJoin(experiences, eq(experiences.id, bookings.experienceId))
      .where(and(eq(bookings.customerId, customerId), eq(bookings.status, 'CONFIRMED'), gt(experiences.startsAt, now)));
    return row?.total ?? 0;
  }
}
