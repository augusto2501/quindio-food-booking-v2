import { Injectable } from '@nestjs/common';
import type { Role } from '@qfb/contracts';
import { IdentityFacade } from '../../identity/index.js';
import { RestaurantsFacade } from '../../restaurants/index.js';
import type { BookingProfile, UserContact } from '../domain/external.js';
import { CustomerDirectory, RestaurantDirectory } from '../domain/ports.js';

/** Adaptador: traduce la fachada pública de restaurants al puerto de reservas. */
@Injectable()
export class FacadeRestaurantDirectory extends RestaurantDirectory {
  constructor(private readonly restaurants: RestaurantsFacade) {
    super();
  }

  bookingProfile(restaurantId: string): Promise<BookingProfile | null> {
    return this.restaurants.findBookingProfile(restaurantId);
  }

  canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean> {
    return this.restaurants.canManage(restaurantId, actor);
  }
}

@Injectable()
export class FacadeCustomerDirectory extends CustomerDirectory {
  constructor(private readonly identity: IdentityFacade) {
    super();
  }

  contacts(customerIds: readonly string[]): Promise<Map<string, UserContact>> {
    return this.identity.findContacts(customerIds);
  }
}
