import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  restaurantSearchSchema,
  type Page,
  type RestaurantDetail,
  type RestaurantSearch,
  type RestaurantSummary,
} from '@qfb/contracts';
import { z } from 'zod';
import { Public } from '../../../shared/security/index.js';
import { RestaurantCatalogService } from '../application/restaurant-catalog.service.js';

const slugParam = { schema: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80) };

/** Catálogo público: cualquiera puede explorar los restaurantes publicados. */
@Public()
@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly catalog: RestaurantCatalogService) {}

  @Get()
  search(@Query({ schema: restaurantSearchSchema }) query: RestaurantSearch): Promise<Page<RestaurantSummary>> {
    return this.catalog.search(query);
  }

  @Get(':slug')
  detail(@Param('slug', slugParam) slug: string): Promise<RestaurantDetail> {
    return this.catalog.detail(slug);
  }
}
