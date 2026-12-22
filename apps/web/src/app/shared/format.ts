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
