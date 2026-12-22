import { z } from 'zod';
import { TABLE_CAPACITY_MAX, type ReservationStatus } from './catalogs.js';
import { isoDateSchema, uuidSchema } from './common.js';

export const partySizeSchema = z.coerce.number().int().min(1).max(TABLE_CAPACITY_MAX);

export const availabilityQuerySchema = z.object({
  date: isoDateSchema,
  partySize: partySizeSchema,
});
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;

export const createReservationSchema = z.object({
  restaurantId: uuidSchema,
  startsAt: z.iso.datetime({ offset: true, message: 'Fecha y hora inválidas' }),
  partySize: partySizeSchema,
  notes: z.string().trim().max(300).optional(),
});
export type CreateReservationInput = z.input<typeof createReservationSchema>;

export const cancelReservationSchema = z.object({
  reason: z.string().trim().min(3).max(200),
});

export const restaurantDayQuerySchema = z.object({ date: isoDateSchema });

export interface AvailabilitySlot {
  startsAt: string;
  time: string;
}

export interface AvailabilityResponse {
  date: string;
  partySize: number;
  reservationMinutes: number;
  slots: AvailabilitySlot[];
}

export interface ReservationView {
  id: string;
  code: string;
  restaurantId: string;
  restaurantName: string;
  tableLabel: string;
  partySize: number;
  startsAt: string;
  endsAt: string;
  status: ReservationStatus;
  notes: string | null;
  canCancel: boolean;
  createdAt: string;
}

export interface OwnerReservationView extends ReservationView {
  customerName: string;
  customerPhone: string;
}
