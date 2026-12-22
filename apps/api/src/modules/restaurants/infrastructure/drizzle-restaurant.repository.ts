import { Injectable } from '@nestjs/common';
import type { MunicipalityCount, OpeningPeriod, Page, RestaurantSearch } from '@qfb/contracts';
import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { conflict } from '../../../shared/domain/domain-error.js';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { RestaurantRepository } from '../domain/ports.js';
import { Restaurant } from '../domain/restaurant.js';
import { diningTables, openingHours, restaurants } from './restaurants.schema.js';

type RestaurantRow = typeof restaurants.$inferSelect;

/** Postgres devuelve `time` como "HH:MM:SS"; el dominio usa "HH:MM". */
const hhmm = (value: string) => value.slice(0, 5);

/** Mejor calificados primero; los que no tienen reseñas, al final. */
const byRating = [
  sql`(${restaurants.ratingSum}::numeric / nullif(${restaurants.ratingCount}, 0)) desc nulls last`,
  desc(restaurants.ratingCount),
];

/** Escapa los comodines de LIKE para que la búsqueda sea literal. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

@Injectable()
export class DrizzleRestaurantRepository extends RestaurantRepository {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async findById(id: string): Promise<Restaurant | null> {
    const [row] = await this.tx.db.select().from(restaurants).where(eq(restaurants.id, id)).limit(1);
    return row ? (await this.hydrate([row]))[0] ?? null : null;
  }

  async findByIds(ids: readonly string[]): Promise<Restaurant[]> {
    if (ids.length === 0) return [];
    const rows = await this.tx.db.select().from(restaurants).where(inArray(restaurants.id, [...ids]));
    return this.hydrate(rows);
  }

  async findPublishedBySlug(slug: string): Promise<Restaurant | null> {
    const [row] = await this.tx.db
      .select()
      .from(restaurants)
      .where(and(eq(restaurants.slug, slug), eq(restaurants.status, 'PUBLISHED')))
      .limit(1);
    return row ? (await this.hydrate([row]))[0] ?? null : null;
  }

  async listByOwner(ownerId: string): Promise<Restaurant[]> {
    const rows = await this.tx.db
      .select()
      .from(restaurants)
      .where(eq(restaurants.ownerId, ownerId))
      .orderBy(asc(restaurants.name));
    return this.hydrate(rows);
  }

  async searchPublished(query: RestaurantSearch): Promise<Page<Restaurant>> {
    const filters: SQL[] = [eq(restaurants.status, 'PUBLISHED')];
    if (query.municipality) filters.push(eq(restaurants.municipality, query.municipality));
    if (query.cuisine) filters.push(eq(restaurants.cuisine, query.cuisine));
    if (query.q) {
      const pattern = `%${escapeLike(query.q)}%`;
      const text = or(ilike(restaurants.name, pattern), ilike(restaurants.description, pattern));
      if (text) filters.push(text);
    }
    const where = and(...filters);
    const [rows, totals] = await Promise.all([
      this.tx.db
        .select()
        .from(restaurants)
        .where(where)
        .orderBy(...(query.sort === 'rating' ? byRating : []), asc(restaurants.name), asc(restaurants.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.tx.db.select({ total: count() }).from(restaurants).where(where),
    ]);
    return {
      items: await this.hydrate(rows),
      page: query.page,
      pageSize: query.pageSize,
      total: totals[0]?.total ?? 0,
    };
  }

  async countPublishedByMunicipality(): Promise<MunicipalityCount[]> {
    const restaurantCount = count();
    return this.tx.db
      .select({ municipality: restaurants.municipality, restaurants: restaurantCount })
      .from(restaurants)
      .where(eq(restaurants.status, 'PUBLISHED'))
      .groupBy(restaurants.municipality)
      .orderBy(desc(restaurantCount), asc(restaurants.municipality));
  }

  async slugExists(slug: string): Promise<boolean> {
    const [row] = await this.tx.db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.slug, slug)).limit(1);
    return row !== undefined;
  }

  async insert(restaurant: Restaurant): Promise<void> {
    await this.tx.run(async () => {
      await this.tx.db.insert(restaurants).values(this.toRow(restaurant));
      await this.writeChildren(restaurant);
    });
  }

  async update(restaurant: Restaurant, expectedVersion: number): Promise<void> {
    await this.tx.run(async () => {
      const { id, createdAt: _createdAt, ...changes } = this.toRow(restaurant);
      const updated = await this.tx.db
        .update(restaurants)
        .set({ ...changes, version: expectedVersion + 1 })
        .where(and(eq(restaurants.id, id), eq(restaurants.version, expectedVersion)))
        .returning({ id: restaurants.id });
      if (updated.length === 0) {
        throw conflict('RESTAURANT_MODIFIED', 'Otra persona modificó este restaurante. Recarga e intenta de nuevo.');
      }
      await this.writeChildren(restaurant);
    });
  }

  private async writeChildren(restaurant: Restaurant): Promise<void> {
    const { id, openingHours: periods, tables } = restaurant.snapshot();
    await this.tx.db.delete(openingHours).where(eq(openingHours.restaurantId, id));
    if (periods.length > 0) {
      await this.tx.db.insert(openingHours).values(periods.map((p) => ({ restaurantId: id, ...p })));
    }
    // Las mesas nunca se borran (las reservas pasadas las referencian): se insertan o actualizan.
    for (const table of tables) {
      await this.tx.db
        .insert(diningTables)
        .values({ ...table, restaurantId: id })
        .onConflictDoUpdate({
          target: diningTables.id,
          set: { label: table.label, capacity: table.capacity, active: table.active },
        });
    }
  }

  /** Los incrementos atómicos evitan que dos reseñas simultáneas se pisen el promedio. */
  async adjustRating(restaurantId: string, deltaSum: number, deltaCount: number): Promise<void> {
    await this.tx.db
      .update(restaurants)
      .set({
        ratingSum: sql`${restaurants.ratingSum} + ${deltaSum}`,
        ratingCount: sql`${restaurants.ratingCount} + ${deltaCount}`,
      })
      .where(eq(restaurants.id, restaurantId));
  }

  private toRow(r: Restaurant): Omit<RestaurantRow, 'ratingSum' | 'ratingCount'> {
    const s = r.snapshot();
    return {
      id: s.id,
      ownerId: s.ownerId,
      slug: s.slug,
      status: s.status,
      ...s.profile,
      version: s.version,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  /** Carga mesas y horarios de varios restaurantes en dos consultas (sin N+1). */
  private async hydrate(rows: RestaurantRow[]): Promise<Restaurant[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [tables, hours] = await Promise.all([
      this.tx.db.select().from(diningTables).where(inArray(diningTables.restaurantId, ids)).orderBy(asc(diningTables.label)),
      this.tx.db.select().from(openingHours).where(inArray(openingHours.restaurantId, ids)).orderBy(asc(openingHours.weekday)),
    ]);
    return rows.map((row) => {
      const { ownerId, slug, status, version, createdAt, updatedAt, id, ratingSum, ratingCount, ...profile } = row;
      const periods: OpeningPeriod[] = hours
        .filter((h) => h.restaurantId === id)
        .map((h) => ({ weekday: h.weekday, opens: hhmm(h.opens), closes: hhmm(h.closes) }));
      return Restaurant.restore({
        id,
        ownerId,
        slug,
        status,
        version,
        rating: { sum: ratingSum, count: ratingCount },
        createdAt,
        updatedAt,
        profile,
        openingHours: periods,
        tables: tables
          .filter((t) => t.restaurantId === id)
          .map((t) => ({ id: t.id, label: t.label, capacity: t.capacity, active: t.active })),
      });
    });
  }
}
