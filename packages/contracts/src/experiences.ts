import { z } from 'zod';
import { COVER_PHOTOS, DISH_PHOTOS, MUNICIPALITIES, type Municipality } from './catalogs.js';
import { multiLine, singleLine } from './common.js';

export const EXPERIENCE_KINDS = [
  'Cata de café',
  'Cena maridada',
  'Clase de cocina',
  'Música en vivo',
  'Recorrido por finca',
] as const;
export type ExperienceKind = (typeof EXPERIENCE_KINDS)[number];

export const EXPERIENCE_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED'] as const;
export type ExperienceStatus = (typeof EXPERIENCE_STATUSES)[number];

export const EXPERIENCE_BOOKING_STATUSES = ['CONFIRMED', 'CANCELLED'] as const;
export type ExperienceBookingStatus = (typeof EXPERIENCE_BOOKING_STATUSES)[number];

/** Fotos del catálogo propio que sirven para una experiencia (portadas y platos, sin repetir). */
export const EXPERIENCE_PHOTOS = [...new Set([...COVER_PHOTOS, ...DISH_PHOTOS])] as [string, ...string[]];

export const EXPERIENCE_RULES = {
  capacityMin: 2,
  capacityMax: 60,
  seatsPerBookingMax: 6,
  priceMaxCop: 2_000_000,
  durationMin: 30,
  durationMax: 480,
  /** El cliente cancela hasta 24 h antes; después llama al restaurante. */
  customerCancelUntilHours: 24,
  /** Se publica con al menos 2 horas de anticipación y como máximo a 6 meses. */
  minLeadMinutes: 120,
  maxAheadDays: 180,
} as const;

export const experienceSchema = z.object({
  title: singleLine(5, 90),
  kind: z.enum(EXPERIENCE_KINDS, { message: 'Elige el tipo de experiencia' }),
  description: multiLine(30, 1200),
  startsAt: z.iso.datetime({ offset: true, message: 'Fecha y hora inválidas' }),
  durationMinutes: z
    .number()
    .int()
    .min(EXPERIENCE_RULES.durationMin, { message: 'Dura al menos 30 minutos' })
    .max(EXPERIENCE_RULES.durationMax, { message: 'Dura máximo 8 horas' })
    .multipleOf(15, { message: 'Usa bloques de 15 minutos' }),
  capacity: z
    .number()
    .int()
    .min(EXPERIENCE_RULES.capacityMin, { message: 'Mínimo 2 cupos' })
    .max(EXPERIENCE_RULES.capacityMax, { message: 'Máximo 60 cupos' }),
  priceCop: z
    .number()
    .int({ message: 'Sin decimales' })
    .min(0)
    .max(EXPERIENCE_RULES.priceMaxCop, { message: 'Máximo $2.000.000' })
    .multipleOf(100, { message: 'Redondea a múltiplos de $100' }),
  photo: z.enum(EXPERIENCE_PHOTOS).nullable().default(null),
});
export type ExperienceInput = z.input<typeof experienceSchema>;

export const bookExperienceSchema = z.object({
  seats: z
    .number()
    .int()
    .min(1, { message: 'Al menos 1 cupo' })
    .max(EXPERIENCE_RULES.seatsPerBookingMax, { message: `Máximo ${EXPERIENCE_RULES.seatsPerBookingMax} cupos por reserva` }),
});

export const experienceSearchSchema = z.object({
  municipality: z.enum(MUNICIPALITIES).optional(),
  kind: z.enum(EXPERIENCE_KINDS).optional(),
});
export type ExperienceSearch = z.infer<typeof experienceSearchSchema>;

export interface ExperienceHost {
  id: string;
  slug: string;
  name: string;
  municipality: Municipality;
}

export interface ExperienceView {
  id: string;
  title: string;
  kind: ExperienceKind;
  description: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  capacity: number;
  seatsLeft: number;
  priceCop: number;
  photo: string | null;
  status: ExperienceStatus;
  host: ExperienceHost;
}

export interface ExperienceBookingView {
  id: string;
  code: string;
  seats: number;
  totalCop: number;
  status: ExperienceBookingStatus;
  canCancel: boolean;
  createdAt: string;
  experience: Pick<ExperienceView, 'id' | 'title' | 'kind' | 'startsAt' | 'endsAt' | 'photo' | 'host'>;
}

export interface ExperienceAttendee {
  bookingId: string;
  code: string;
  name: string;
  phone: string;
  seats: number;
  status: ExperienceBookingStatus;
}
