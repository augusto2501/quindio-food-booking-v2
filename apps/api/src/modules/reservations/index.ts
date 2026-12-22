/** API pública del módulo reservations. */
export { ReservationsModule } from './reservations.module.js';
export { ReservationsFacade, type VisitFacts } from './application/reservations.facade.js';
export {
  RESERVATION_CANCELLED,
  RESERVATION_CONFIRMED,
  type ReservationCancelledEvent,
  type ReservationConfirmedEvent,
} from './domain/events.js';
export { formatLocal } from './domain/local-time.js';
