/** API pública del módulo experiences. */
export { ExperiencesModule } from './experiences.module.js';
export {
  EXPERIENCE_BOOKED,
  EXPERIENCE_BOOKING_CANCELLED,
  type ExperienceBookedEvent,
  type ExperienceBookingCancelledEvent,
} from './domain/events.js';
