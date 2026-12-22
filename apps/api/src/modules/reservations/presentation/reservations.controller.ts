import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  availabilityQuerySchema,
  cancelReservationSchema,
  createReservationSchema,
  restaurantDayQuerySchema,
  statsQuerySchema,
  uuidSchema,
  type AvailabilityQuery,
  type AvailabilityResponse,
  type OwnerReservationView,
  type ReservationView,
  type RestaurantStats,
  type StatsQuery,
} from '@qfb/contracts';
import { z } from 'zod';
import { CurrentUser, Public, Roles, type AuthenticatedUser } from '../../../shared/security/index.js';
import { ReservationsService } from '../application/reservations.service.js';

const idParam = { schema: uuidSchema };
const closeBody = z.object({ outcome: z.enum(['COMPLETED', 'NO_SHOW']) });

@Controller()
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Public()
  @Get('restaurants/:restaurantId/availability')
  availability(
    @Param('restaurantId', idParam) restaurantId: string,
    @Query({ schema: availabilityQuerySchema }) query: AvailabilityQuery,
  ): Promise<AvailabilityResponse> {
    return this.reservations.availability(restaurantId, query.date, query.partySize);
  }

  @Roles('CUSTOMER')
  @Post('reservations')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  book(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createReservationSchema }) body: z.output<typeof createReservationSchema>,
  ): Promise<ReservationView> {
    return this.reservations.book(user, {
      restaurantId: body.restaurantId,
      startsAt: new Date(body.startsAt),
      partySize: body.partySize,
      notes: body.notes,
    });
  }

  @Roles('CUSTOMER')
  @Get('reservations/mine')
  mine(@CurrentUser() user: AuthenticatedUser): Promise<ReservationView[]> {
    return this.reservations.listMine(user);
  }

  /** Cancela el cliente o el restaurante; el dominio decide quién puede y hasta cuándo. */
  @Post('reservations/:id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: cancelReservationSchema }) body: z.output<typeof cancelReservationSchema>,
  ): Promise<ReservationView> {
    return this.reservations.cancel(user, id, body.reason);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Post('reservations/:id/close')
  @HttpCode(200)
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: closeBody }) body: z.output<typeof closeBody>,
  ): Promise<OwnerReservationView> {
    return this.reservations.close(user, id, body.outcome);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Get('owner/restaurants/:restaurantId/reservations')
  restaurantDay(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Query({ schema: restaurantDayQuerySchema }) query: z.output<typeof restaurantDayQuerySchema>,
  ): Promise<OwnerReservationView[]> {
    return this.reservations.restaurantDay(user, restaurantId, query.date);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Get('owner/restaurants/:restaurantId/stats')
  stats(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Query({ schema: statsQuerySchema }) query: StatsQuery,
  ): Promise<RestaurantStats> {
    return this.reservations.stats(user, restaurantId, query.days);
  }
}
