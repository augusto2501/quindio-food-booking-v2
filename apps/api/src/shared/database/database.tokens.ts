import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

export const DATABASE = Symbol('DATABASE');
export const PG_POOL = Symbol('PG_POOL');

/** La base o una transacción abierta: Drizzle las usa igual. */
export type Database = NodePgDatabase<Record<string, unknown>>;
