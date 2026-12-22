import type { DomainEvent } from '../../../shared/domain/events.js';

export const EXPERIENCE_BOOKED = 'experiences.booked';
export const EXPERIENCE_BOOKING_CANCELLED = 'experiences.booking-cancelled';

interface BookingFacts {
  readonly bookingId: string;
  readonly code: string;
  readonly customerId: string;
  readonly experienceTitle: string;
  readonly restaurantName: string;
  readonly startsAt: string;
  readonly seats: number;
  readonly totalCop: number;
}

export interface ExperienceBookedEvent extends DomainEvent, BookingFacts {
  readonly name: typeof EXPERIENCE_BOOKED;
}

export interface ExperienceBookingCancelledEvent extends DomainEvent, BookingFacts {
  readonly name: typeof EXPERIENCE_BOOKING_CANCELLED;
  readonly cancelledByHost: boolean;
}
