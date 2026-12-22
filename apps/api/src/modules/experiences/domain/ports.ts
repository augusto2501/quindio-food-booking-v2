import type { ExperienceKind, Municipality, Role } from '@qfb/contracts';
import type { Booking } from './booking.js';
import type { Experience } from './experience.js';

export abstract class ExperienceRepository {
  abstract findById(id: string): Promise<Experience | null>;
  /** Próximas publicadas, de la más cercana a la más lejana (máximo `limit`). */
  abstract listUpcomingPublished(from: Date, filter: { kind?: ExperienceKind; restaurantId?: string; limit: number }): Promise<Experience[]>;
  abstract listByRestaurant(restaurantId: string): Promise<Experience[]>;
  abstract insert(experience: Experience): Promise<void>;
  /** Guarda datos y estado; nunca toca los cupos ocupados. */
  abstract update(experience: Experience): Promise<void>;
  /**
   * Ocupa cupos con un UPDATE condicional (atómico): solo si sigue publicada,
   * no ha empezado y alcanzan. Devuelve false si no se pudo.
   */
  abstract takeSeats(experienceId: string, seats: number, now: Date): Promise<boolean>;
  abstract releaseSeats(experienceId: string, seats: number): Promise<void>;
}

export abstract class BookingRepository {
  /** Lanza `alreadyBooked` si el cliente ya tiene una inscripción activa en esa experiencia. */
  abstract insert(booking: Booking): Promise<void>;
  abstract update(booking: Booking): Promise<void>;
  abstract findById(id: string): Promise<Booking | null>;
  abstract listByCustomer(customerId: string): Promise<Booking[]>;
  abstract listByExperience(experienceId: string): Promise<Booking[]>;
  abstract countUpcomingByCustomer(customerId: string, now: Date): Promise<number>;
}

export abstract class BookingCodeGenerator {
  abstract next(): string;
}

/** El restaurante que organiza, tal como lo ve este módulo. */
export interface Host {
  id: string;
  slug: string;
  name: string;
  municipality: Municipality;
  ownerId: string;
  isPublished: boolean;
}

export interface Attendee {
  fullName: string;
  phone: string;
}

/** Capa anticorrupción hacia restaurants e identity. */
export abstract class HostDirectory {
  abstract find(restaurantId: string): Promise<Host | null>;
  abstract findMany(ids: readonly string[]): Promise<Map<string, Host>>;
  abstract publishedIdBySlug(slug: string): Promise<string | null>;
  abstract canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean>;
}

export abstract class AttendeeDirectory {
  abstract find(userIds: readonly string[]): Promise<Map<string, Attendee>>;
}
