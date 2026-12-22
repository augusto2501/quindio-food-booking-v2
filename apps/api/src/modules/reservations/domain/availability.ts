import { BOOKING_RULES, minutesOfDay, type OpeningPeriod } from '@qfb/contracts';
import { localDateTimeToInstant, weekdayOf } from './local-time.js';
import type { CandidateTable, TableAssignmentStrategy } from './table-assignment.js';

const MINUTE_MS = 60_000;

export interface Occupation {
  tableId: string;
  startsAt: Date;
  endsAt: Date;
}

export interface AvailabilityInput {
  date: string;
  partySize: number;
  reservationMinutes: number;
  openingHours: readonly OpeningPeriod[];
  tables: readonly (CandidateTable & { active: boolean })[];
  occupations: readonly Occupation[];
  now: Date;
}

export interface Slot {
  startsAt: Date;
  endsAt: Date;
  /** Mesas libres para el grupo, de mejor a peor opción. */
  tables: CandidateTable[];
}

const overlaps = (a: { startsAt: Date; endsAt: Date }, b: { startsAt: Date; endsAt: Date }) =>
  a.startsAt < b.endsAt && b.startsAt < a.endsAt;

/** ¿La fecha está dentro de la ventana en que se aceptan reservas? */
export function isWithinBookingWindow(startsAt: Date, now: Date): boolean {
  const earliest = now.getTime() + BOOKING_RULES.minLeadMinutes * MINUTE_MS;
  const latest = now.getTime() + BOOKING_RULES.maxDaysAhead * 24 * 60 * MINUTE_MS;
  return startsAt.getTime() >= earliest && startsAt.getTime() <= latest;
}

/**
 * Cálculo puro de disponibilidad (sin base de datos, fácil de probar): franjas
 * cada 30 min dentro del horario, con la reserva completa antes del cierre,
 * dentro de la ventana permitida y con al menos una mesa libre donde quepa
 * el grupo.
 */
export function computeSlots(input: AvailabilityInput, strategy: TableAssignmentStrategy): Slot[] {
  const period = input.openingHours.find((p) => p.weekday === weekdayOf(input.date));
  if (!period) return [];

  const candidates = input.tables.filter((t) => t.active && t.capacity >= input.partySize);
  if (candidates.length === 0) return [];

  const slots: Slot[] = [];
  const lastStart = minutesOfDay(period.closes) - input.reservationMinutes;
  for (let minute = minutesOfDay(period.opens); minute <= lastStart; minute += BOOKING_RULES.slotStepMinutes) {
    const startsAt = localDateTimeToInstant(input.date, minute);
    if (!isWithinBookingWindow(startsAt, input.now)) continue;
    const window = { startsAt, endsAt: new Date(startsAt.getTime() + input.reservationMinutes * MINUTE_MS) };
    const free = candidates.filter(
      (table) => !input.occupations.some((o) => o.tableId === table.id && overlaps(o, window)),
    );
    if (free.length > 0) slots.push({ ...window, tables: strategy.rank(free, input.partySize) });
  }
  return slots;
}
