import { Injectable } from '@nestjs/common';
import type { Role } from '@qfb/contracts';
import { IdentityFacade } from '../../identity/index.js';
import { ReservationsFacade } from '../../reservations/index.js';
import { RestaurantsFacade } from '../../restaurants/index.js';
import { AuthorDirectory, ReviewedRestaurants, VisitLookup } from '../domain/ports.js';
import type { Visit } from '../domain/review.js';

@Injectable()
export class FacadeVisitLookup extends VisitLookup {
  constructor(private readonly reservations: ReservationsFacade) {
    super();
  }

  findVisit(reservationId: string): Promise<Visit | null> {
    return this.reservations.findVisit(reservationId);
  }
}

@Injectable()
export class FacadeReviewedRestaurants extends ReviewedRestaurants {
  constructor(private readonly restaurants: RestaurantsFacade) {
    super();
  }

  async publishedIdBySlug(slug: string): Promise<string | null> {
    return (await this.restaurants.findPublishedCardBySlug(slug))?.id ?? null;
  }

  canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean> {
    return this.restaurants.canManage(restaurantId, actor);
  }

  adjustRating(restaurantId: string, deltaSum: number, deltaCount: number): Promise<void> {
    return this.restaurants.adjustRating(restaurantId, deltaSum, deltaCount);
  }
}

@Injectable()
export class FacadeAuthorDirectory extends AuthorDirectory {
  constructor(private readonly identity: IdentityFacade) {
    super();
  }

  async fullName(userId: string): Promise<string | null> {
    return (await this.identity.findContacts([userId])).get(userId)?.fullName ?? null;
  }
}
