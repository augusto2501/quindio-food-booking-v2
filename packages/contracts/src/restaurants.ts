import { z } from 'zod';
import type { RatingSummary } from './reviews.js';
import {
  COVER_PHOTOS,
  CUISINES,
  MUNICIPALITIES,
  RESERVATION_MINUTES_OPTIONS,
  TABLE_CAPACITY_MAX,
  TABLE_CAPACITY_MIN,
  type CoverPhoto,
  type Cuisine,
  type Municipality,
  type RestaurantStatus,
} from './catalogs.js';
import { minutesOfDay, paginationQuerySchema, singleLine, timeOfDaySchema } from './common.js';
import { colombianMobileSchema } from './identity.js';

export const openingPeriodSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    opens: timeOfDaySchema,
    closes: timeOfDaySchema,
  })
  .refine((p) => minutesOfDay(p.closes) > minutesOfDay(p.opens), {
    message: 'La hora de cierre debe ser posterior a la de apertura',
    path: ['closes'],
  });
export type OpeningPeriod = z.infer<typeof openingPeriodSchema>;

/** Un horario por día como máximo: así nunca hay dos franjas que se crucen. */
export const openingHoursSchema = z
  .array(openingPeriodSchema)
  .max(7)
  .refine((periods) => new Set(periods.map((p) => p.weekday)).size === periods.length, {
    message: 'Cada día puede aparecer una sola vez',
  });

export const restaurantProfileSchema = z.object({
  name: singleLine(3, 80),
  description: z.string().trim().min(40, { message: 'Describe el lugar en al menos 40 caracteres' }).max(1200),
  municipality: z.enum(MUNICIPALITIES, { message: 'Municipio del Quindío inválido' }),
  address: singleLine(5, 160),
  cuisine: z.enum(CUISINES, { message: 'Tipo de cocina inválido' }),
  phone: colombianMobileSchema,
  priceLevel: z.number().int().min(1).max(4),
  reservationMinutes: z
    .number()
    .int()
    .refine((v) => (RESERVATION_MINUTES_OPTIONS as readonly number[]).includes(v), {
      message: 'Duración de reserva no permitida',
    }),
  coverPhoto: z.enum(COVER_PHOTOS, { message: 'Foto de portada no disponible' }).nullable().default(null),
});
export type RestaurantProfileInput = z.input<typeof restaurantProfileSchema>;

export const tableSchema = z.object({
  label: singleLine(1, 30),
  capacity: z.number().int().min(TABLE_CAPACITY_MIN).max(TABLE_CAPACITY_MAX),
  active: z.boolean().default(true),
});
export type TableInput = z.input<typeof tableSchema>;

export const restaurantSearchSchema = paginationQuerySchema.extend({
  municipality: z.enum(MUNICIPALITIES).optional(),
  cuisine: z.enum(CUISINES).optional(),
  q: z.string().trim().max(60).optional(),
  /** Orden del listado: por nombre o mejor calificados primero. */
  sort: z.enum(['name', 'rating']).default('name'),
});
export type RestaurantSearch = z.infer<typeof restaurantSearchSchema>;

export interface TableView {
  id: string;
  label: string;
  capacity: number;
  active: boolean;
}

export interface RestaurantSummary {
  id: string;
  slug: string;
  name: string;
  municipality: Municipality;
  cuisine: Cuisine;
  priceLevel: number;
  maxPartySize: number;
  coverPhoto: CoverPhoto | null;
  /** null mientras el restaurante no tenga reseñas. */
  rating: RatingSummary | null;
}

/** Cuántos restaurantes publicados tiene cada municipio (solo los que tienen alguno). */
export interface MunicipalityCount {
  municipality: Municipality;
  restaurants: number;
}

export interface RestaurantDetail extends RestaurantSummary {
  description: string;
  address: string;
  phone: string;
  reservationMinutes: number;
  openingHours: OpeningPeriod[];
}

export interface OwnerRestaurant extends RestaurantDetail {
  status: RestaurantStatus;
  tables: TableView[];
  updatedAt: string;
}
