import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  createReviewSchema,
  reviewReplySchema,
  reviewsQuerySchema,
  uuidSchema,
  type MyReviewView,
  type ReviewsPage,
  type ReviewsQuery,
  type ReviewView,
} from '@qfb/contracts';
import { z } from 'zod';
import { CurrentUser, Public, Roles, type AuthenticatedUser } from '../../../shared/security/index.js';
import { ReviewsService } from '../application/reviews.service.js';

const idParam = { schema: uuidSchema };
const slugParam = { schema: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120) };

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Public()
  @Get('restaurants/:slug/reviews')
  publicPage(
    @Param('slug', slugParam) slug: string,
    @Query({ schema: reviewsQuerySchema }) query: ReviewsQuery,
  ): Promise<ReviewsPage> {
    return this.reviews.publicPage(slug, query);
  }

  @Roles('CUSTOMER')
  @Post('reviews')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  write(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createReviewSchema }) body: z.output<typeof createReviewSchema>,
  ): Promise<MyReviewView> {
    return this.reviews.write(user, body);
  }

  @Roles('CUSTOMER')
  @Get('reviews/mine')
  mine(@CurrentUser() user: AuthenticatedUser): Promise<MyReviewView[]> {
    return this.reviews.mine(user);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Get('owner/restaurants/:restaurantId/reviews')
  ownerPage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Query({ schema: reviewsQuerySchema }) query: ReviewsQuery,
  ): Promise<ReviewsPage> {
    return this.reviews.ownerPage(user, restaurantId, query);
  }

  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @Put('owner/restaurants/:restaurantId/reviews/:reviewId/reply')
  reply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId', idParam) restaurantId: string,
    @Param('reviewId', idParam) reviewId: string,
    @Body({ schema: reviewReplySchema }) body: z.output<typeof reviewReplySchema>,
  ): Promise<ReviewView> {
    return this.reviews.reply(user, restaurantId, reviewId, body.reply);
  }
}
