import { Module } from '@nestjs/common';
import { RestaurantCatalogService } from './application/restaurant-catalog.service.js';
import { RestaurantManagementService } from './application/restaurant-management.service.js';
import { RestaurantsFacade } from './application/restaurants.facade.js';
import { RestaurantRepository } from './domain/ports.js';
import { DrizzleRestaurantRepository } from './infrastructure/drizzle-restaurant.repository.js';
import { OwnerRestaurantsController } from './presentation/owner-restaurants.controller.js';
import { RestaurantsController } from './presentation/restaurants.controller.js';

@Module({
  controllers: [RestaurantsController, OwnerRestaurantsController],
  providers: [
    RestaurantCatalogService,
    RestaurantManagementService,
    RestaurantsFacade,
    { provide: RestaurantRepository, useClass: DrizzleRestaurantRepository },
  ],
  exports: [RestaurantsFacade],
})
export class RestaurantsModule {}
