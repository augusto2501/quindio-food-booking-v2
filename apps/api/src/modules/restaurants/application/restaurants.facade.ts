import { Injectable } from '@nestjs/common';
import type { OpeningPeriod, Role } from '@qfb/contracts';
import { RestaurantRepository } from '../domain/ports.js';

/** Lo que el módulo de reservas necesita saber de un restaurante para reservar. */
export interface BookingProfile {
  id: string;
  name: string;
  ownerId: string;
  isPublished: boolean;
  reservationMinutes: number;
  openingHours: readonly OpeningPeriod[];
  tables: readonly { id: string; label: string; capacity: number; active: boolean }[];
}

/** API pública del módulo restaurants para los demás módulos. */
@Injectable()
export class RestaurantsFacade {
  constructor(private readonly restaurants: RestaurantRepository) {}

  async findBookingProfile(restaurantId: string): Promise<BookingProfile | null> {
    const r = await this.restaurants.findById(restaurantId);
    if (!r) return null;
    return {
      id: r.id,
      name: r.profile.name,
      ownerId: r.ownerId,
      isPublished: r.isPublished,
      reservationMinutes: r.profile.reservationMinutes,
      openingHours: r.openingHours,
      tables: r.tables,
    };
  }

  /** ¿Puede este actor gestionar las reservas del restaurante? */
  async canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean> {
    if (actor.role === 'ADMIN') return (await this.restaurants.findById(restaurantId)) !== null;
    const r = await this.restaurants.findById(restaurantId);
    return r !== null && actor.role === 'RESTAURANT_OWNER' && r.ownerId === actor.id;
  }
}
