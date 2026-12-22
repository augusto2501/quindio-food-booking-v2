import { z } from 'zod';

export const STATS_RANGES = [7, 30, 90] as const;

export const statsQuerySchema = z.object({
  days: z.coerce
    .number()
    .int()
    .refine((v) => (STATS_RANGES as readonly number[]).includes(v), { message: 'Rango inválido: 7, 30 o 90 días' })
    .default(30),
});
export type StatsQuery = z.infer<typeof statsQuerySchema>;

/** Estadísticas del restaurante en hora local de Colombia, sin datos personales de clientes. */
export interface RestaurantStats {
  /** Primer y último día del rango (AAAA-MM-DD, ambos incluidos). */
  from: string;
  to: string;
  totals: {
    /** Reservas hechas para el rango, sin contar las canceladas. */
    reservations: number;
    /** Personas esperadas en esas reservas. */
    covers: number;
    completed: number;
    noShow: number;
    cancelled: number;
    /** Reservas confirmadas desde hoy en adelante. */
    upcoming: number;
  };
  /** Proporción de inasistencias sobre las reservas ya cerradas; null si no hay cerradas. */
  noShowRate: number | null;
  /** Proporción de canceladas sobre todas las del rango; null si no hay ninguna. */
  cancellationRate: number | null;
  byDay: { date: string; reservations: number; covers: number }[];
  /** Reservas por hora de llegada (0 a 23). */
  byHour: { hour: number; reservations: number }[];
  /** Reservas por día de la semana (0 = domingo). */
  byWeekday: { weekday: number; reservations: number }[];
}
