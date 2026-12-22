import { Module } from '@nestjs/common';
import { MenuService } from './application/menu.service.js';
import { RestaurantCatalogService } from './application/restaurant-catalog.service.js';
import { RestaurantManagementService } from './application/restaurant-management.service.js';
import { RestaurantsFacade } from './application/restaurants.facade.js';
import { MenuRepository, RestaurantRepository } from './domain/ports.js';
import { DrizzleMenuRepository } from './infrastructure/drizzle-menu.repository.js';
import { DrizzleRestaurantRepository } from './infrastructure/drizzle-restaurant.repository.js';
import { OwnerMenuController, PublicMenuController } from './presentation/menu.controller.js';
import { OwnerRestaurantsController } from './presentation/owner-restaurants.controller.js';
import { RestaurantsController } from './presentation/restaurants.controller.js';

@Module({
  controllers: [RestaurantsController, PublicMenuController, OwnerRestaurantsController, OwnerMenuController],
  providers: [
    RestaurantCatalogService,
    RestaurantManagementService,
    RestaurantsFacade,
    MenuService,
    { provide: MenuRepository, useClass: DrizzleMenuRepository },
    { provide: RestaurantRepository, useClass: DrizzleRestaurantRepository },
  ],
  exports: [RestaurantsFacade],
})
export class RestaurantsModule {}
