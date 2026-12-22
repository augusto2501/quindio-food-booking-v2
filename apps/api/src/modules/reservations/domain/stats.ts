import type { ReservationStatus, RestaurantStats } from '@qfb/contracts';
import { weekdayOf } from './local-time.js';

/** Fila agregada que entrega el repositorio: un día local, una hora local y un estado. */
export interface ActivityRow {
  day: string;
  hour: number;
  status: ReservationStatus;
  reservations: number;
  covers: number;
}

const DAY_MS = 86_400_000;

/** Suma días a una fecha de calendario (AAAA-MM-DD) sin pasar por la zona horaria del servidor. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10);
}

const ratio = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 1000) / 1000);

/**
 * Arma las estadísticas a partir de filas agregadas. Las canceladas cuentan
 * solo para la tasa de cancelación; el resto de indicadores usa las demás.
 * Todos los días, horas y días de la semana aparecen aunque tengan cero.
 */
export function buildStats(input: { from: string; to: string; rows: readonly ActivityRow[]; upcoming: number }): RestaurantStats {
  const days: string[] = [];
  for (let d = input.from; d <= input.to; d = addDays(d, 1)) days.push(d);

  const byDay = new Map(days.map((date) => [date, { date, reservations: 0, covers: 0 }]));
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, reservations: 0 }));
  const byWeekday = Array.from({ length: 7 }, (_, weekday) => ({ weekday, reservations: 0 }));
  const totals = { reservations: 0, covers: 0, completed: 0, noShow: 0, cancelled: 0, upcoming: input.upcoming };

  for (const row of input.rows) {
    if (row.status === 'CANCELLED') {
      totals.cancelled += row.reservations;
      continue;
    }
    totals.reservations += row.reservations;
    totals.covers += row.covers;
    if (row.status === 'COMPLETED') totals.completed += row.reservations;
    if (row.status === 'NO_SHOW') totals.noShow += row.reservations;
    const day = byDay.get(row.day);
    if (day) {
      day.reservations += row.reservations;
      day.covers += row.covers;
    }
    byHour[row.hour]!.reservations += row.reservations;
    byWeekday[weekdayOf(row.day)]!.reservations += row.reservations;
  }

  return {
    from: input.from,
    to: input.to,
    totals,
    noShowRate: ratio(totals.noShow, totals.completed + totals.noShow),
    cancellationRate: ratio(totals.cancelled, totals.reservations + totals.cancelled),
    byDay: [...byDay.values()],
    byHour,
    byWeekday,
  };
}
