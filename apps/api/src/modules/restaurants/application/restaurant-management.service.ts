import { Injectable } from '@nestjs/common';
import type { OpeningPeriod, OwnerRestaurant, Role } from '@qfb/contracts';
import { Clock } from '../../../shared/domain/clock.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { UnitOfWork } from '../../../shared/database/transaction-context.js';
import { RestaurantRepository } from '../domain/ports.js';
import {
  onlyOwnersCreate,
  Restaurant,
  restaurantNotFound,
  type DiningTable,
  type RestaurantProfile,
} from '../domain/restaurant.js';
import { slugify } from '../domain/slug.js';
import { toOwnerView } from './restaurant.mapper.js';

export interface Actor {
  id: string;
  role: Role;
}

const MAX_SLUG_ATTEMPTS = 5;

/** Casos de uso del dueño del restaurante (y del administrador). */
@Injectable()
export class RestaurantManagementService {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
  ) {}

  async create(actor: Actor, profile: RestaurantProfile): Promise<OwnerRestaurant> {
    if (actor.role !== 'RESTAURANT_OWNER') throw onlyOwnersCreate();
    const restaurant = Restaurant.create({
      id: this.ids.next(),
      ownerId: actor.id,
      slug: await this.uniqueSlug(profile.name, profile.municipality),
      profile,
      now: this.clock.now(),
    });
    await this.restaurants.insert(restaurant);
    return toOwnerView(restaurant);
  }

  async listMine(actor: Actor): Promise<OwnerRestaurant[]> {
    return (await this.restaurants.listByOwner(actor.id)).map(toOwnerView);
  }

  async get(actor: Actor, id: string): Promise<OwnerRestaurant> {
    return toOwnerView(await this.load(actor, id));
  }

  updateProfile(actor: Actor, id: string, profile: RestaurantProfile): Promise<OwnerRestaurant> {
    return this.change(actor, id, (r, now) => r.updateProfile(profile, now));
  }

  setOpeningHours(actor: Actor, id: string, periods: OpeningPeriod[]): Promise<OwnerRestaurant> {
    return this.change(actor, id, (r, now) => r.setOpeningHours(periods, now));
  }

  addTable(actor: Actor, id: string, table: Omit<DiningTable, 'id'>): Promise<OwnerRestaurant> {
    return this.change(actor, id, (r, now) => r.addTable({ ...table, id: this.ids.next() }, now));
  }

  updateTable(actor: Actor, id: string, tableId: string, table: Omit<DiningTable, 'id'>): Promise<OwnerRestaurant> {
    return this.change(actor, id, (r, now) => r.updateTable(tableId, table, now));
  }

  publish(actor: Actor, id: string): Promise<OwnerRestaurant> {
    return this.change(actor, id, (r, now) => r.publish(now));
  }

  unpublish(actor: Actor, id: string): Promise<OwnerRestaurant> {
    return this.change(actor, id, (r, now) => r.unpublish(now));
  }

  /** Plantilla de todo cambio: cargar, verificar dueño, aplicar la regla y guardar con versión. */
  private change(
    actor: Actor,
    id: string,
    apply: (restaurant: Restaurant, now: Date) => Restaurant,
  ): Promise<OwnerRestaurant> {
    return this.uow.run(async () => {
      const current = await this.load(actor, id);
      const next = apply(current, this.clock.now());
      await this.restaurants.update(next, current.version);
      return toOwnerView(Restaurant.restore({ ...next.snapshot(), version: current.version + 1 }));
    });
  }

  private async load(actor: Actor, id: string): Promise<Restaurant> {
    const restaurant = await this.restaurants.findById(id);
    if (!restaurant) throw restaurantNotFound();
    restaurant.assertManageableBy(actor);
    return restaurant;
  }

  private async uniqueSlug(name: string, municipality: string): Promise<string> {
    const base = slugify(name, municipality);
    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
      const candidate = attempt === 0 ? base : `${base}-${this.ids.next().slice(0, 6)}`;
      if (!(await this.restaurants.slugExists(candidate))) return candidate;
    }
    return `${base}-${this.ids.next()}`;
  }
}
