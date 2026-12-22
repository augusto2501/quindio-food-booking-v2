import { describe, expect, it } from 'vitest';
import { Reservation } from './reservation.js';

const customer = { id: 'cliente-1', role: 'CUSTOMER' as const };
const owner = { id: 'dueno-1', role: 'RESTAURANT_OWNER' as const };
const startsAt = new Date('2026-12-24T19:00:00-05:00');
const confirmed = () =>
  Reservation.confirm({
    id: 'res-1',
    code: 'QFB-ABC234',
    restaurantId: 'r1',
    restaurantName: 'Fonda del Cafetal',
    tableId: 't1',
    tableLabel: 'Mesa 1',
    customerId: customer.id,
    partySize: 2,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 90 * 60_000),
    notes: null,
    now: new Date('2026-12-20T10:00:00-05:00'),
    actor: customer,
  });
const hoursBefore = (h: number) => new Date(startsAt.getTime() - h * 3_600_000);

describe('Reservation', () => {
  it('nace confirmada y deja el primer registro de historial', () => {
    const r = confirmed();
    expect(r.status).toBe('CONFIRMED');
    expect(r.pendingChange).toMatchObject({ status: 'CONFIRMED', actorId: customer.id });
  });

  it('el cliente cancela hasta 2 horas antes, con motivo registrado', () => {
    const cancelled = confirmed().cancel(customer, hoursBefore(3), 'Cambio de planes', false);
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.pendingChange).toMatchObject({ status: 'CANCELLED', reason: 'Cambio de planes', actorRole: 'CUSTOMER' });
  });

  it('el cliente ya no cancela a menos de 2 horas', () => {
    expect(() => confirmed().cancel(customer, hoursBefore(1), 'Tarde', false)).toThrow(/hasta 2 horas antes/);
  });

  it('el restaurante cancela hasta la hora de la reserva', () => {
    expect(confirmed().cancel(owner, hoursBefore(0.5), 'Corte de luz', true).status).toBe('CANCELLED');
    expect(() => confirmed().cancel(owner, hoursBefore(-0.1), 'Tarde', true)).toThrow(/ya empezó/);
  });

  it('otro cliente no puede cancelarla', () => {
    expect(() => confirmed().cancel({ id: 'otro', role: 'CUSTOMER' }, hoursBefore(5), 'x', false)).toThrow(/No puedes/);
  });

  it('no se cancela dos veces', () => {
    const cancelled = confirmed().cancel(customer, hoursBefore(3), 'x', false);
    expect(() => cancelled.cancel(customer, hoursBefore(3), 'x', false)).toThrow(/ya no está activa/);
  });

  it('se marca cumplida o inasistencia solo desde la hora de la reserva', () => {
    expect(() => confirmed().close('COMPLETED', owner, hoursBefore(1))).toThrow(/Todavía no/);
    expect(confirmed().close('NO_SHOW', owner, hoursBefore(-0.5)).status).toBe('NO_SHOW');
  });
});
