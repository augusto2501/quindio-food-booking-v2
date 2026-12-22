import { conflict, notFound, ruleViolation } from '../../../shared/domain/domain-error.js';

export const reservationNotFound = () => notFound('RESERVATION_NOT_FOUND', 'Reserva no encontrada');
export const restaurantNotBookable = () =>
  notFound('RESTAURANT_NOT_FOUND', 'Restaurante no encontrado o sin reservas disponibles');
export const slotTaken = () =>
  conflict('RESERVATION_SLOT_TAKEN', 'Ese horario acaba de ocuparse. Escoge otro, por favor.');
export const slotUnavailable = () =>
  ruleViolation('SLOT_UNAVAILABLE', 'No hay mesa disponible para ese horario y tamaño de grupo');
export const outsideBookingWindow = () =>
  ruleViolation('OUTSIDE_BOOKING_WINDOW', 'Reserva con al menos 1 hora de anticipación y máximo 60 días');
export const tooManyUpcoming = (max: number) =>
  ruleViolation('TOO_MANY_UPCOMING_RESERVATIONS', `Puedes tener máximo ${max} reservas activas a la vez`);
export const overlappingReservation = () =>
  ruleViolation('OVERLAPPING_RESERVATION', 'Ya tienes una reserva activa que se cruza con ese horario');
