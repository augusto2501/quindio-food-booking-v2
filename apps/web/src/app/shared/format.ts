import { PRICE_LEVEL_RANGES, RESTAURANT_TIME_ZONE, WEEKDAYS } from '@qfb/contracts';

const dateTime = new Intl.DateTimeFormat('es-CO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: RESTAURANT_TIME_ZONE,
});
const dayLabel = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: RESTAURANT_TIME_ZONE,
});

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
/** "lun 21 dic": corto y sin comas para los botones de día. */
export const formatDay = (date: string) =>
  dayLabel.format(new Date(`${date}T12:00:00-05:00`)).replace(/[.,]/g, '').replace(/ de /g, ' ');
export const weekdayName = (weekday: number) => WEEKDAYS[weekday] ?? '';
export const priceSymbols = (level: number) => '$'.repeat(level);

/** Rango de gasto por persona del nivel de precio (1 a 4). */
export const priceRange = (level: number): string => PRICE_LEVEL_RANGES[level as 1 | 2 | 3 | 4] ?? '';

/** Rango corto para espacios reducidos (tarjetas): "$25.000 – 50.000". */
const PRICE_LEVEL_SHORT: Record<1 | 2 | 3 | 4, string> = {
  1: 'Hasta $25.000',
  2: '$25.000 – 50.000',
  3: '$50.000 – 90.000',
  4: 'Desde $90.000',
};
export const priceRangeShort = (level: number): string => PRICE_LEVEL_SHORT[level as 1 | 2 | 3 | 4] ?? '';

/** Precio en pesos colombianos sin decimales: 38000 → "$38.000". */
const copFormatter = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const formatCop = (value: number): string => copFormatter.format(value).replace(/\s/g, '');

/** Hoy en Colombia como AAAA-MM-DD, más `offsetDays`. */
export function localDate(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: RESTAURANT_TIME_ZONE }).format(now);
}

/** "12:00" → "12:00 m.", "19:30" → "7:30 p. m." */
export function formatTime(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const suffix = h < 12 ? 'a. m.' : h === 12 && m === 0 ? 'm.' : 'p. m.';
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`;
}

const monthYear = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: RESTAURANT_TIME_ZONE });
/** "2026-12-19" → "diciembre de 2026". */
export const formatMonthYear = (date: string) => monthYear.format(new Date(`${date}T12:00:00-05:00`));

const shortDate = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: RESTAURANT_TIME_ZONE });
const hourMinute = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: RESTAURANT_TIME_ZONE });
/** Partes de una fecha para tarjetas: día del mes, mes corto y hora local. */
export function dateParts(iso: string): { day: string; month: string; weekday: string; time: string } {
  const d = new Date(iso);
  const parts = Object.fromEntries(shortDate.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    day: parts['day'] ?? '',
    month: (parts['month'] ?? '').replace('.', ''),
    weekday: (parts['weekday'] ?? '').replace('.', ''),
    time: hourMinute.format(d),
  };
}

/** 90 → "1 h 30 min". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}
