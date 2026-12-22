import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { ReservationsModule } from '../reservations/index.js';
import { RestaurantsModule } from '../restaurants/index.js';
import { ReviewsService } from './application/reviews.service.js';
import { AuthorDirectory, ReviewedRestaurants, ReviewRepository, VisitLookup } from './domain/ports.js';
import {
  FacadeAuthorDirectory,
  FacadeReviewedRestaurants,
  FacadeVisitLookup,
} from './infrastructure/directory.adapters.js';
import { DrizzleReviewRepository } from './infrastructure/drizzle-review.repository.js';
import { ReviewsController } from './presentation/reviews.controller.js';

/** Reseñas verificadas: depende de reservas (la visita), restaurantes (el promedio) e identidad (el autor). */
@Module({
  imports: [ReservationsModule, RestaurantsModule, IdentityModule],
  controllers: [ReviewsController],
  providers: [
    ReviewsService,
    { provide: ReviewRepository, useClass: DrizzleReviewRepository },
    { provide: VisitLookup, useClass: FacadeVisitLookup },
    { provide: ReviewedRestaurants, useClass: FacadeReviewedRestaurants },
    { provide: AuthorDirectory, useClass: FacadeAuthorDirectory },
  ],
})
export class ReviewsModule {}
