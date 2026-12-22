import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Role } from '@qfb/contracts';
import { IdentityFacade } from '../../identity/index.js';
import { RestaurantsFacade } from '../../restaurants/index.js';
import { AttendeeDirectory, BookingCodeGenerator, HostDirectory, type Attendee, type Host } from '../domain/ports.js';

/** Sin 0/O ni 1/I: el código se dicta por teléfono sin confusiones. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class RandomBookingCodeGenerator extends BookingCodeGenerator {
  next(): string {
    let code = '';
    for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    return `EXP-${code}`;
  }
}

@Injectable()
export class FacadeHostDirectory extends HostDirectory {
  constructor(private readonly restaurants: RestaurantsFacade) {
    super();
  }

  find(restaurantId: string): Promise<Host | null> {
    return this.restaurants.findCard(restaurantId);
  }

  findMany(ids: readonly string[]): Promise<Map<string, Host>> {
    return this.restaurants.findCards(ids);
  }

  async publishedIdBySlug(slug: string): Promise<string | null> {
    return (await this.restaurants.findPublishedCardBySlug(slug))?.id ?? null;
  }

  canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean> {
    return this.restaurants.canManage(restaurantId, actor);
  }
}

@Injectable()
export class FacadeAttendeeDirectory extends AttendeeDirectory {
  constructor(private readonly identity: IdentityFacade) {
    super();
  }

  async find(userIds: readonly string[]): Promise<Map<string, Attendee>> {
    const contacts = await this.identity.findContacts(userIds);
    return new Map([...contacts].map(([id, c]) => [id, { fullName: c.fullName, phone: c.phone }]));
  }
}
