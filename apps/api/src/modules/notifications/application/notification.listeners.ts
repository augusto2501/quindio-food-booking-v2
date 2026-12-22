import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import type { Env } from '../../../shared/config/env.js';
import {
  EXPERIENCE_BOOKED,
  EXPERIENCE_BOOKING_CANCELLED,
  type ExperienceBookedEvent,
  type ExperienceBookingCancelledEvent,
} from '../../experiences/index.js';
import { IdentityFacade, USER_REGISTERED, type UserRegisteredEvent } from '../../identity/index.js';
import {
  formatLocal,
  RESERVATION_CANCELLED,
  RESERVATION_CONFIRMED,
  type ReservationCancelledEvent,
  type ReservationConfirmedEvent,
} from '../../reservations/index.js';
import { templates } from '../domain/templates.js';
import { NotificationDispatcher } from './notification-dispatcher.js';

/**
 * Reacciona a eventos de otros módulos (patrón Observer). Notificaciones
 * depende de ellos, pero ellos no saben que notificaciones existe.
 */
@Injectable()
export class NotificationListeners {
  private readonly webOrigin: string;

  constructor(
    private readonly dispatcher: NotificationDispatcher,
    private readonly identity: IdentityFacade,
    config: ConfigService<Env, true>,
  ) {
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true });
  }

  @OnEvent(USER_REGISTERED, { async: true, promisify: true })
  async onUserRegistered(event: UserRegisteredEvent): Promise<void> {
    const contact = await this.identity.findContact(event.userId);
    if (!contact) return;
    await this.dispatcher.dispatch({
      key: `welcome:${event.userId}`,
      template: 'welcome',
      recipientId: event.userId,
      email: templates.welcome({ to: contact.email, name: contact.fullName, webOrigin: this.webOrigin }),
    });
  }

  @OnEvent(RESERVATION_CONFIRMED, { async: true, promisify: true })
  async onReservationConfirmed(event: ReservationConfirmedEvent): Promise<void> {
    const contact = await this.identity.findContact(event.customerId);
    if (!contact) return;
    await this.dispatcher.dispatch({
      key: `reservation-confirmed:${event.reservationId}`,
      template: 'reservation-confirmed',
      recipientId: event.customerId,
      email: templates.reservationConfirmed({
        to: contact.email,
        name: contact.fullName,
        restaurant: event.restaurantName,
        when: formatLocal(new Date(event.startsAt)),
        partySize: event.partySize,
        table: event.tableLabel,
        code: event.code,
        webOrigin: this.webOrigin,
      }),
    });
  }

  @OnEvent(RESERVATION_CANCELLED, { async: true, promisify: true })
  async onReservationCancelled(event: ReservationCancelledEvent): Promise<void> {
    const contact = await this.identity.findContact(event.customerId);
    if (!contact) return;
    await this.dispatcher.dispatch({
      key: `reservation-cancelled:${event.reservationId}`,
      template: 'reservation-cancelled',
      recipientId: event.customerId,
      email: templates.reservationCancelled({
        to: contact.email,
        name: contact.fullName,
        restaurant: event.restaurantName,
        when: formatLocal(new Date(event.startsAt)),
        code: event.code,
        byRestaurant: event.cancelledByRestaurant,
        reason: event.reason,
        webOrigin: this.webOrigin,
      }),
    });
  }

  @OnEvent(EXPERIENCE_BOOKED, { async: true, promisify: true })
  async onExperienceBooked(event: ExperienceBookedEvent): Promise<void> {
    const contact = await this.identity.findContact(event.customerId);
    if (!contact) return;
    await this.dispatcher.dispatch({
      key: `experience-booked:${event.bookingId}`,
      template: 'experience-booked',
      recipientId: event.customerId,
      email: templates.experienceBooked({
        to: contact.email,
        name: contact.fullName,
        experience: event.experienceTitle,
        restaurant: event.restaurantName,
        when: formatLocal(new Date(event.startsAt)),
        seats: event.seats,
        totalCop: event.totalCop,
        code: event.code,
        webOrigin: this.webOrigin,
      }),
    });
  }

  @OnEvent(EXPERIENCE_BOOKING_CANCELLED, { async: true, promisify: true })
  async onExperienceBookingCancelled(event: ExperienceBookingCancelledEvent): Promise<void> {
    const contact = await this.identity.findContact(event.customerId);
    if (!contact) return;
    await this.dispatcher.dispatch({
      key: `experience-cancelled:${event.bookingId}`,
      template: 'experience-cancelled',
      recipientId: event.customerId,
      email: templates.experienceBookingCancelled({
        to: contact.email,
        name: contact.fullName,
        experience: event.experienceTitle,
        restaurant: event.restaurantName,
        when: formatLocal(new Date(event.startsAt)),
        code: event.code,
        byHost: event.cancelledByHost,
        webOrigin: this.webOrigin,
      }),
    });
  }
}
