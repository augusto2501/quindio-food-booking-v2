import { Injectable } from '@nestjs/common';
import { RESTAURANT_TIME_ZONE } from '@qfb/contracts';
import { and, asc, count, desc, eq, gt, gte, inArray, lt, sql, sum } from 'drizzle-orm';
import { PG_EXCLUSION_VIOLATION, PG_UNIQUE_VIOLATION, pgErrorCode } from '../../../shared/database/pg-errors.js';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import type { Occupation } from '../domain/availability.js';
import type { ActivityRow } from '../domain/stats.js';
import { slotTaken } from '../domain/errors.js';
import { ReservationRepository } from '../domain/ports.js';
import { Reservation } from '../domain/reservation.js';
import { reservationHistory, reservations } from './reservations.schema.js';

const CUSTOMER_HISTORY_LIMIT = 50;

@Injectable()
export class DrizzleReservationRepository extends ReservationRepository {
  constructor(
    private readonly tx: TransactionContext,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  async findById(id: string): Promise<Reservation | null> {
    const [row] = await this.tx.db.select().from(reservations).where(eq(reservations.id, id)).limit(1);
    return row ? Reservation.restore(row) : null;
  }

  async occupations(tableIds: readonly string[], from: Date, to: Date): Promise<Occupation[]> {
    if (tableIds.length === 0) return [];
    return this.tx.db
      .select({ tableId: reservations.tableId, startsAt: reservations.startsAt, endsAt: reservations.endsAt })
      .from(reservations)
      .where(
        and(
          inArray(reservations.tableId, [...tableIds]),
          eq(reservations.status, 'CONFIRMED'),
          lt(reservations.startsAt, to),
          gt(reservations.endsAt, from),
        ),
      );
  }

  async listByCustomer(customerId: string): Promise<Reservation[]> {
    const rows = await this.tx.db
      .select()
      .from(reservations)
      .where(eq(reservations.customerId, customerId))
      .orderBy(desc(reservations.startsAt))
      .limit(CUSTOMER_HISTORY_LIMIT);
    return rows.map((row) => Reservation.restore(row));
  }

  async listByRestaurant(restaurantId: string, from: Date, to: Date): Promise<Reservation[]> {
    const rows = await this.tx.db
      .select()
      .from(reservations)
      .where(and(eq(reservations.restaurantId, restaurantId), gte(reservations.startsAt, from), lt(reservations.startsAt, to)))
      .orderBy(asc(reservations.startsAt), asc(reservations.tableLabel));
    return rows.map((row) => Reservation.restore(row));
  }

  async activity(restaurantId: string, from: Date, to: Date): Promise<ActivityRow[]> {
    const local = sql`(${reservations.startsAt} at time zone ${RESTAURANT_TIME_ZONE})`;
    const day = sql<string>`to_char(${local}, 'YYYY-MM-DD')`;
    const hour = sql<number>`extract(hour from ${local})::int`;
    const rows = await this.tx.db
      .select({ day, hour, status: reservations.status, reservations: count(), covers: sum(reservations.partySize) })
      .from(reservations)
      .where(and(eq(reservations.restaurantId, restaurantId), gte(reservations.startsAt, from), lt(reservations.startsAt, to)))
      // Por posición: la zona horaria viaja como parámetro y Postgres no reconoce
      // dos parámetros distintos como la misma expresión del SELECT.
      .groupBy(sql`1, 2, 3`);
    return rows.map((r) => ({ ...r, hour: Number(r.hour), covers: Number(r.covers ?? 0) }));
  }

  async countUpcomingByRestaurant(restaurantId: string, now: Date): Promise<number> {
    const [row] = await this.tx.db
      .select({ total: count() })
      .from(reservations)
      .where(and(eq(reservations.restaurantId, restaurantId), eq(reservations.status, 'CONFIRMED'), gte(reservations.startsAt, now)));
    return row?.total ?? 0;
  }

  async countUpcomingByCustomer(customerId: string, now: Date): Promise<number> {
    const [row] = await this.tx.db
      .select({ total: count() })
      .from(reservations)
      .where(and(eq(reservations.customerId, customerId), eq(reservations.status, 'CONFIRMED'), gt(reservations.startsAt, now)));
    return row?.total ?? 0;
  }

  async customerHasOverlap(customerId: string, from: Date, to: Date): Promise<boolean> {
    const [row] = await this.tx.db
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.customerId, customerId),
          eq(reservations.status, 'CONFIRMED'),
          lt(reservations.startsAt, to),
          gt(reservations.endsAt, from),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async insert(reservation: Reservation): Promise<void> {
    try {
      await this.tx.run(async () => {
        await this.tx.db.insert(reservations).values({ ...reservation.snapshot() });
        await this.appendHistory(reservation);
      });
    } catch (error: unknown) {
      const code = pgErrorCode(error);
      // 23P01: la restricción de exclusión detectó un cruce de horario en la mesa.
      if (code === PG_EXCLUSION_VIOLATION) throw slotTaken();
      // Colisión del código aleatorio (improbable): se trata igual, el servicio reintenta.
      if (code === PG_UNIQUE_VIOLATION) throw slotTaken();
      throw error;
    }
  }

  async update(reservation: Reservation): Promise<void> {
    await this.tx.run(async () => {
      const { id, status, updatedAt } = reservation.snapshot();
      await this.tx.db.update(reservations).set({ status, updatedAt }).where(eq(reservations.id, id));
      await this.appendHistory(reservation);
    });
  }

  private async appendHistory(reservation: Reservation): Promise<void> {
    const change = reservation.pendingChange;
    if (!change) return;
    await this.tx.db.insert(reservationHistory).values({
      id: this.ids.next(),
      reservationId: reservation.id,
      ...change,
    });
  }
}
