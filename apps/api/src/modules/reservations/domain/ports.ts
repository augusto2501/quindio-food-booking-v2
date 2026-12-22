import type { Role } from '@qfb/contracts';
import type { BookingProfile, UserContact } from './external.js';
import type { Occupation } from './availability.js';
import type { Reservation } from './reservation.js';
import type { ActivityRow } from './stats.js';

export abstract class ReservationRepository {
  abstract findById(id: string): Promise<Reservation | null>;
  /** Reservas confirmadas de esas mesas que se cruzan con [from, to). */
  abstract occupations(tableIds: readonly string[], from: Date, to: Date): Promise<Occupation[]>;
  abstract listByCustomer(customerId: string): Promise<Reservation[]>;
  abstract listByRestaurant(restaurantId: string, from: Date, to: Date): Promise<Reservation[]>;
  abstract countUpcomingByCustomer(customerId: string, now: Date): Promise<number>;
  /** Reservas agregadas por día local, hora local y estado, con [from, to) en instantes. */
  abstract activity(restaurantId: string, from: Date, to: Date): Promise<ActivityRow[]>;
  abstract countUpcomingByRestaurant(restaurantId: string, now: Date): Promise<number>;
  abstract customerHasOverlap(customerId: string, from: Date, to: Date): Promise<boolean>;
  /** Lanza `SlotTaken` si la mesa ya está ocupada en ese horario (restricción de exclusión). */
  abstract insert(reservation: Reservation): Promise<void>;
  abstract update(reservation: Reservation): Promise<void>;
}

/**
 * Capa anticorrupción: reservas no conoce el módulo restaurants por dentro,
 * solo este puerto con lo que necesita. El adaptador usa la fachada pública.
 */
export abstract class RestaurantDirectory {
  abstract bookingProfile(restaurantId: string): Promise<BookingProfile | null>;
  abstract canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean>;
}

export abstract class CustomerDirectory {
  abstract contacts(customerIds: readonly string[]): Promise<Map<string, UserContact>>;
}

export abstract class ReservationCodeGenerator {
  abstract next(): string;
}
