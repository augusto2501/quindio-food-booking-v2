import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  openingHoursSchema,
  restaurantProfileSchema,
  tableSchema,
  uuidSchema,
  type OwnerRestaurant,
} from '@qfb/contracts';
import { z } from 'zod';
import { CurrentUser, Roles, type AuthenticatedUser } from '../../../shared/security/index.js';
import { RestaurantManagementService } from '../application/restaurant-management.service.js';

const idParam = { schema: uuidSchema };
const openingHoursBody = z.object({ periods: openingHoursSchema });
/** `active` es opcional y vale true por defecto, como dice el contrato compartido. */
const tableBody = tableSchema;

/** Gestión de restaurantes por su dueño. Cada operación verifica que el restaurante sea suyo. */
@Roles('RESTAURANT_OWNER', 'ADMIN')
@Controller('owner/restaurants')
export class OwnerRestaurantsController {
  constructor(private readonly management: RestaurantManagementService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<OwnerRestaurant[]> {
    return this.management.listMine(user);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: restaurantProfileSchema }) body: z.output<typeof restaurantProfileSchema>,
  ): Promise<OwnerRestaurant> {
    return this.management.create(user, body);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string): Promise<OwnerRestaurant> {
    return this.management.get(user, id);
  }

  @Put(':id')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: restaurantProfileSchema }) body: z.output<typeof restaurantProfileSchema>,
  ): Promise<OwnerRestaurant> {
    return this.management.updateProfile(user, id, body);
  }

  @Put(':id/opening-hours')
  setOpeningHours(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: openingHoursBody }) body: z.output<typeof openingHoursBody>,
  ): Promise<OwnerRestaurant> {
    return this.management.setOpeningHours(user, id, body.periods);
  }

  @Post(':id/tables')
  addTable(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: tableBody }) body: z.output<typeof tableBody>,
  ): Promise<OwnerRestaurant> {
    return this.management.addTable(user, id, body);
  }

  @Patch(':id/tables/:tableId')
  updateTable(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Param('tableId', idParam) tableId: string,
    @Body({ schema: tableBody }) body: z.output<typeof tableBody>,
  ): Promise<OwnerRestaurant> {
    return this.management.updateTable(user, id, tableId, body);
  }

  @Post(':id/publish')
  @HttpCode(200)
  publish(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string): Promise<OwnerRestaurant> {
    return this.management.publish(user, id);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  unpublish(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string): Promise<OwnerRestaurant> {
    return this.management.unpublish(user, id);
  }
}
