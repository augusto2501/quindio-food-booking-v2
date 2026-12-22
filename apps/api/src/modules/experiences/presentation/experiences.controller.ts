import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  bookExperienceSchema,
  experienceSchema,
  experienceSearchSchema,
  uuidSchema,
  type ExperienceAttendee,
  type ExperienceBookingView,
  type ExperienceSearch,
  type ExperienceView,
} from '@qfb/contracts';
import { z } from 'zod';
import { CurrentUser, Public, Roles, type AuthenticatedUser } from '../../../shared/security/index.js';
import { ExperiencesService } from '../application/experiences.service.js';
import type { ExperienceDetails } from '../domain/experience.js';

const idParam = { schema: uuidSchema };
const slugParam = { schema: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120) };
type ExperienceBody = z.output<typeof experienceSchema>;

const toDetails = (body: ExperienceBody): ExperienceDetails => ({ ...body, startsAt: new Date(body.startsAt) });

@Controller()
export class ExperiencesController {
  constructor(private readonly experiences: ExperiencesService) {}

  // ── Público ──
  @Public()
  @Get('experiences')
  list(@Query({ schema: experienceSearchSchema }) query: ExperienceSearch): Promise<ExperienceView[]> {
    return this.experiences.listUpcoming(query);
  }

  /** Antes de `experiences/:id` para que "mine" no se tome como un id. */
  @Roles('CUSTOMER')
  @Get('experiences/bookings/mine')
  mine(@CurrentUser() user: AuthenticatedUser): Promise<ExperienceBookingView[]> {
    return this.experiences.mine(user);
  }

  @Public()
  @Get('experiences/:id')
  detail(@Param('id', idParam) id: string): Promise<ExperienceView> {
    return this.experiences.detail(id);
  }

  @Public()
  @Get('restaurants/:slug/experiences')
  byRestaurant(@Param('slug', slugParam) slug: string): Promise<ExperienceView[]> {
    return this.experiences.listByRestaurantSlug(slug);
  }

  // ── Cliente ──
  @Roles('CUSTOMER')
  @Post('experiences/:id/bookings')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  book(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body({ schema: bookExperienceSchema }) body: z.output<typeof bookExperienceSchema>,
  ): Promise<ExperienceBookingView> {
    return this.experiences.book(user, id, body.seats);
  }

  @Roles('CUSTOMER')
  @Post('experiences/bookings/:id/cancel')
  @HttpCode(200)
  cancelBooking(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string): Promise<ExperienceBookingView> {
    return this.experiences.cancelBooking(user, id);
  }

  // ── Restaurante ──
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Get('owner/restaurants/:restaurantId/experiences')
  ownerList(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
  ): Promise<ExperienceView[]> {
    return this.experiences.listForOwner(user, restaurantId);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Post('owner/restaurants/:restaurantId/experiences')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Body({ schema: experienceSchema }) body: ExperienceBody,
  ): Promise<ExperienceView> {
    return this.experiences.create(user, restaurantId, toDetails(body));
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Put('owner/restaurants/:restaurantId/experiences/:experienceId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Param('experienceId', idParam) experienceId: string,
    @Body({ schema: experienceSchema }) body: ExperienceBody,
  ): Promise<ExperienceView> {
    return this.experiences.update(user, restaurantId, experienceId, toDetails(body));
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Post('owner/restaurants/:restaurantId/experiences/:experienceId/publish')
  @HttpCode(200)
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Param('experienceId', idParam) experienceId: string,
  ): Promise<ExperienceView> {
    return this.experiences.publish(user, restaurantId, experienceId);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Post('owner/restaurants/:restaurantId/experiences/:experienceId/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Param('experienceId', idParam) experienceId: string,
  ): Promise<ExperienceView> {
    return this.experiences.cancel(user, restaurantId, experienceId);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Get('owner/restaurants/:restaurantId/experiences/:experienceId/attendees')
  attendees(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Param('experienceId', idParam) experienceId: string,
  ): Promise<ExperienceAttendee[]> {
    return this.experiences.attendeesOf(user, restaurantId, experienceId);
  }
}
