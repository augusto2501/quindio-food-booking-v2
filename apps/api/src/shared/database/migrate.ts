/**
 * Proceso de migraciones (servicio `migrate` de docker compose). Corre con el
 * usuario dueño del esquema y, al terminar, da al usuario de la API solo
 * permisos de datos (SELECT/INSERT/UPDATE/DELETE): la API no puede borrar ni
 * alterar tablas aunque la comprometan (principio de mínimo privilegio).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { withPassword } from './connection-url.js';

const MODULE_SCHEMAS = ['identity', 'restaurants', 'reservations', 'notifications', 'reviews', 'experiences'] as const;
const APPEND_ONLY_TABLES = ['reservations.reservation_history'] as const;
/** Se actualizan (respuesta, cancelación) pero nunca se borran: la evidencia se conserva. */
const NO_DELETE_TABLES = ['reviews.reviews', 'experiences.bookings'] as const;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable ${name}`);
  return value;
}

/** Lee `NAME` o, si no está, el archivo indicado en `NAME_FILE` (Docker secrets). */
function secret(name: string): string {
  const file = process.env[`${name}_FILE`];
  return file ? readFileSync(file, 'utf8').trim() : required(name);
}

async function main(): Promise<void> {
  const appRole = required('DATABASE_APP_ROLE');
  if (!/^[a-z_][a-z0-9_]{2,62}$/.test(appRole)) throw new Error('DATABASE_APP_ROLE inválido');

  const pool = new pg.Pool({
    connectionString: withPassword(required('DATABASE_MIGRATOR_URL'), secret('DATABASE_MIGRATOR_PASSWORD')),
    max: 1,
  });
  try {
    const migrationsFolder = join(import.meta.dirname, '../../../drizzle');
    await migrate(drizzle(pool), { migrationsFolder });
    for (const schema of MODULE_SCHEMAS) {
      await pool.query(`GRANT USAGE ON SCHEMA ${schema} TO ${appRole}`);
      await pool.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schema} TO ${appRole}`,
      );
      await pool.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${schema} TO ${appRole}`);
    }
    // Historiales de solo anexar: la API puede agregar registros, nunca cambiarlos ni borrarlos.
    for (const table of APPEND_ONLY_TABLES) {
      await pool.query(`REVOKE UPDATE, DELETE ON ${table} FROM ${appRole}`);
    }
    for (const table of NO_DELETE_TABLES) {
      await pool.query(`REVOKE DELETE ON ${table} FROM ${appRole}`);
    }
    process.stdout.write('Migraciones aplicadas y permisos de la API actualizados\n');
  } finally {
    await pool.end();
  }
}

/** El mensaje de Drizzle dice qué consulta falló; la causa (de pg) dice por qué. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause instanceof Error ? ` · causa: ${error.cause.message}` : '';
  return `${error.message.split('\n')[0]}${cause}`;
}

main().catch((error: unknown) => {
  process.stderr.write(`Falló la migración: ${describe(error)}\n`);
  process.exit(1);
});
