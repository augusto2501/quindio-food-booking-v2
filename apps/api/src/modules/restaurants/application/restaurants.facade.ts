import { Injectable } from '@nestjs/common';
import type { Municipality, OpeningPeriod, Role } from '@qfb/contracts';
import { RestaurantRepository } from '../domain/ports.js';
import type { Restaurant } from '../domain/restaurant.js';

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

/** Lo que otros módulos muestran del restaurante que organiza algo (experiencias, reseñas). */
export interface RestaurantCard {
  id: string;
  slug: string;
  name: string;
  municipality: Municipality;
  ownerId: string;
  isPublished: boolean;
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

  async findCard(restaurantId: string): Promise<RestaurantCard | null> {
    const r = await this.restaurants.findById(restaurantId);
    return r ? toCard(r) : null;
  }

  async findPublishedCardBySlug(slug: string): Promise<RestaurantCard | null> {
    const r = await this.restaurants.findPublishedBySlug(slug);
    return r ? toCard(r) : null;
  }

  async findCards(ids: readonly string[]): Promise<Map<string, RestaurantCard>> {
    const found = await this.restaurants.findByIds([...new Set(ids)]);
    return new Map(found.map((r) => [r.id, toCard(r)]));
  }

  /** Lo usa el módulo reviews dentro de su transacción: suma o resta estrellas al promedio. */
  adjustRating(restaurantId: string, deltaSum: number, deltaCount: number): Promise<void> {
    return this.restaurants.adjustRating(restaurantId, deltaSum, deltaCount);
  }
}

function toCard(r: Restaurant): RestaurantCard {
  return {
    id: r.id,
    slug: r.slug,
    name: r.profile.name,
    municipality: r.profile.municipality,
    ownerId: r.ownerId,
    isPublished: r.isPublished,
  };
}
