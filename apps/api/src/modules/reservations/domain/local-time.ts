import { RESTAURANT_UTC_OFFSET, minutesOfDay } from '@qfb/contracts';

/**
 * Hora local de los restaurantes (Colombia, UTC-5 fijo, sin horario de
 * verano). Todo se guarda en UTC (timestamptz); se convierte solo aquí.
 */
const OFFSET_MINUTES = -5 * 60;
const MINUTE_MS = 60_000;

/** "2026-12-24" + 1170 (19:30) → instante UTC. */
export function localDateTimeToInstant(date: string, minutes: number): Date {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return new Date(`${date}T${hh}:${mm}:00${RESTAURANT_UTC_OFFSET}`);
}

/** Día de la semana (0 = domingo) de una fecha local AAAA-MM-DD. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

function toLocal(instant: Date): Date {
  return new Date(instant.getTime() + OFFSET_MINUTES * MINUTE_MS);
}

/** Instante → "HH:MM" en hora local. */
export function localTimeOf(instant: Date): string {
  return toLocal(instant).toISOString().slice(11, 16);
}

/** Instante → "AAAA-MM-DD" en hora local. */
export function localDateOf(instant: Date): string {
  return toLocal(instant).toISOString().slice(0, 10);
}

/** Instante → minutos desde la medianoche local. */
export function localMinutesOf(instant: Date): number {
  return minutesOfDay(localTimeOf(instant));
}

/** Inicio y fin (exclusivo) del día local, en UTC. */
export function localDayBounds(date: string): { from: Date; to: Date } {
  const from = localDateTimeToInstant(date, 0);
  return { from, to: new Date(from.getTime() + 24 * 60 * MINUTE_MS) };
}

/** Formato para correos y vistas: "martes 24 de diciembre de 2026, 7:30 p. m.". */
export function formatLocal(instant: Date): string {
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(instant);
}
