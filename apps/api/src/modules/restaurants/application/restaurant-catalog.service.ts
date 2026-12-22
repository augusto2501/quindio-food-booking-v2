import { Injectable } from '@nestjs/common';
import type { MunicipalityCount, Page, RestaurantDetail, RestaurantSearch, RestaurantSummary } from '@qfb/contracts';
import { RestaurantRepository } from '../domain/ports.js';
import { restaurantNotFound } from '../domain/restaurant.js';
import { toDetail, toSummary } from './restaurant.mapper.js';

/** Consultas públicas: solo restaurantes publicados. */
@Injectable()
export class RestaurantCatalogService {
  constructor(private readonly restaurants: RestaurantRepository) {}

  async search(query: RestaurantSearch): Promise<Page<RestaurantSummary>> {
    const page = await this.restaurants.searchPublished(query);
    return { ...page, items: page.items.map(toSummary) };
  }

  municipalities(): Promise<MunicipalityCount[]> {
    return this.restaurants.countPublishedByMunicipality();
  }

  async detail(slug: string): Promise<RestaurantDetail> {
    const restaurant = await this.restaurants.findPublishedBySlug(slug);
    if (!restaurant) throw restaurantNotFound();
    return toDetail(restaurant);
  }
}
