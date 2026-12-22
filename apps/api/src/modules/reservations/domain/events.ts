import type { DomainEvent } from '../../../shared/domain/events.js';

export const RESERVATION_CONFIRMED = 'reservations.confirmed';
export const RESERVATION_CANCELLED = 'reservations.cancelled';

interface ReservationFacts {
  readonly reservationId: string;
  readonly code: string;
  readonly customerId: string;
  readonly restaurantName: string;
  readonly tableLabel: string;
  readonly partySize: number;
  readonly startsAt: string;
}

export interface ReservationConfirmedEvent extends DomainEvent, ReservationFacts {
  readonly name: typeof RESERVATION_CONFIRMED;
}

export interface ReservationCancelledEvent extends DomainEvent, ReservationFacts {
  readonly name: typeof RESERVATION_CANCELLED;
  readonly cancelledByRestaurant: boolean;
  readonly reason: string;
}
