import type { MunicipalityCount, Page, RestaurantSearch } from '@qfb/contracts';
import type { MenuItem } from './menu-item.js';
import type { Restaurant } from './restaurant.js';

export abstract class RestaurantRepository {
  abstract findById(id: string): Promise<Restaurant | null>;
  abstract findByIds(ids: readonly string[]): Promise<Restaurant[]>;
  abstract findPublishedBySlug(slug: string): Promise<Restaurant | null>;
  abstract listByOwner(ownerId: string): Promise<Restaurant[]>;
  abstract searchPublished(query: RestaurantSearch): Promise<Page<Restaurant>>;
  /** Municipios con restaurantes publicados, de más a menos restaurantes. */
  abstract countPublishedByMunicipality(): Promise<MunicipalityCount[]>;
  /** Suma (o resta) estrellas y reseñas con un incremento atómico. */
  abstract adjustRating(restaurantId: string, deltaSum: number, deltaCount: number): Promise<void>;
  abstract slugExists(slug: string): Promise<boolean>;
  abstract insert(restaurant: Restaurant): Promise<void>;
  /** Guarda solo si nadie lo modificó desde que se leyó (versión); si no, lanza conflicto. */
  abstract update(restaurant: Restaurant, expectedVersion: number): Promise<void>;
}

export abstract class MenuRepository {
  /** Carta de un restaurante ordenada por categoría y posición. */
  abstract listByRestaurant(restaurantId: string): Promise<MenuItem[]>;
  abstract insert(item: MenuItem): Promise<void>;
  abstract update(item: MenuItem): Promise<void>;
  abstract delete(restaurantId: string, itemId: string): Promise<boolean>;
}
