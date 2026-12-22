import type { Page, RestaurantSearch } from '@qfb/contracts';
import type { Restaurant } from './restaurant.js';

export abstract class RestaurantRepository {
  abstract findById(id: string): Promise<Restaurant | null>;
  abstract findPublishedBySlug(slug: string): Promise<Restaurant | null>;
  abstract listByOwner(ownerId: string): Promise<Restaurant[]>;
  abstract searchPublished(query: RestaurantSearch): Promise<Page<Restaurant>>;
  abstract slugExists(slug: string): Promise<boolean>;
  abstract insert(restaurant: Restaurant): Promise<void>;
  /** Guarda solo si nadie lo modificó desde que se leyó (versión); si no, lanza conflicto. */
  abstract update(restaurant: Restaurant, expectedVersion: number): Promise<void>;
}
