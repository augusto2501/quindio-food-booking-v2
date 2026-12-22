import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/domain/clock.js';
import { DomainEventPublisher, type DomainEvent } from '../../../shared/domain/events.js';
import { SequentialIdGenerator } from '../../../shared/domain/id-generator.js';
import { InMemoryUnitOfWork } from '../../../shared/database/transaction-context.js';
import type { Occupation } from '../domain/availability.js';
import { slotTaken } from '../domain/errors.js';
import type { BookingProfile, UserContact } from '../domain/external.js';
import { CustomerDirectory, ReservationCodeGenerator, ReservationRepository, RestaurantDirectory } from '../domain/ports.js';
import type { Reservation } from '../domain/reservation.js';
import { BestFitTableStrategy } from '../domain/table-assignment.js';
import { MAX_UPCOMING_PER_CUSTOMER, ReservationsService } from './reservations.service.js';

class InMemoryReservations extends ReservationRepository {
  readonly rows = new Map<string, Reservation>();
  /** Simula que otra persona ocupó estas mesas justo antes del INSERT. */
  readonly stolenTables = new Set<string>();
  private active() { return [...this.rows.values()].filter((r) => r.status === 'CONFIRMED').map((r) => r.snapshot()); }
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async occupations(tableIds: readonly string[], from: Date, to: Date): Promise<Occupation[]> {
    return this.active().filter((r) => tableIds.includes(r.tableId) && r.startsAt < to && r.endsAt > from);
  }
  async listByCustomer(customerId: string) { return [...this.rows.values()].filter((r) => r.customerId === customerId); }
  async listByRestaurant(restaurantId: string) { return [...this.rows.values()].filter((r) => r.restaurantId === restaurantId); }
  async countUpcomingByCustomer(customerId: string, now: Date) {
    return this.active().filter((r) => r.customerId === customerId && r.startsAt > now).length;
  }
  async activity() { return []; }
  async countUpcomingByRestaurant(restaurantId: string, now: Date) {
    return this.active().filter((r) => r.restaurantId === restaurantId && r.startsAt >= now).length;
  }
  async customerHasOverlap(customerId: string, from: Date, to: Date) {
    return this.active().some((r) => r.customerId === customerId && r.startsAt < to && r.endsAt > from);
  }
  async insert(reservation: Reservation) {
    if (this.stolenTables.has(reservation.snapshot().tableId)) throw slotTaken();
    this.rows.set(reservation.id, reservation);
  }
  async update(reservation: Reservation) { this.rows.set(reservation.id, reservation); }
}

const profile: BookingProfile = {
  id: 'r1',
  name: 'Fonda del Cafetal',
  ownerId: 'dueno',
  isPublished: true,
  reservationMinutes: 90,
  openingHours: [{ weekday: 4, opens: '18:00', closes: '22:00' }],
  tables: [
    { id: 'mesa-2', label: 'Mesa 2', capacity: 2, active: true },
    { id: 'mesa-4', label: 'Mesa 4', capacity: 4, active: true },
  ],
};

class Restaurants extends RestaurantDirectory {
  constructor(private readonly p: BookingProfile | null) { super(); }
  async bookingProfile() { return this.p; }
  async canManage(_: string, actor: { id: string }) { return actor.id === 'dueno'; }
}

class Customers extends CustomerDirectory {
  async contacts(ids: readonly string[]) {
    return new Map<string, UserContact>(ids.map((id) => [id, { id, fullName: 'Ana', email: 'a@e.co', phone: '3105551234' }]));
  }
}

class Codes extends ReservationCodeGenerator {
  private n = 0;
  next() { this.n += 1; return `QFB-AAAA${String(this.n).padStart(2, '2')}`; }
}

class RecordingEvents extends DomainEventPublisher {
  readonly published: DomainEvent[] = [];
  publishAfterCommit<E extends DomainEvent>(event: E) { this.published.push(event); }
}

const ana = { id: 'ana', role: 'CUSTOMER' as const };
const at = (time: string) => new Date(`2026-12-24T${time}:00-05:00`);

describe('ReservationsService', () => {
  let repo: InMemoryReservations;
  let events: RecordingEvents;
  let clock: FixedClock;
  let service: ReservationsService;

  const build = (p: BookingProfile | null = profile) =>
    new ReservationsService(
      repo,
      new Restaurants(p),
      new Customers(),
      new BestFitTableStrategy(),
      new Codes(),
      new SequentialIdGenerator(),
      clock,
      new InMemoryUnitOfWork(),
      events,
    );

  beforeEach(() => {
    repo = new InMemoryReservations();
    events = new RecordingEvents();
    clock = new FixedClock(new Date('2026-12-20T12:00:00-05:00'));
    service = build();
  });

  it('reserva en la mesa de mejor ajuste y anuncia la confirmación', async () => {
    const view = await service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 });
    expect(view).toMatchObject({ tableLabel: 'Mesa 2', status: 'CONFIRMED', canCancel: true });
    expect(events.published.map((e) => e.name)).toEqual(['reservations.confirmed']);
  });

  it('si otra persona toma la mesa en el mismo instante, usa la siguiente mejor', async () => {
    repo.stolenTables.add('mesa-2');
    const view = await service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 });
    expect(view.tableLabel).toBe('Mesa 4');
  });

  it('si ya no queda ninguna mesa, responde que el horario se ocupó', async () => {
    repo.stolenTables.add('mesa-2');
    repo.stolenTables.add('mesa-4');
    await expect(service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 })).rejects.toMatchObject({
      code: 'RESERVATION_SLOT_TAKEN',
    });
  });

  it('rechaza horas que no corresponden a una franja ofrecida', async () => {
    await expect(service.book(ana, { restaurantId: 'r1', startsAt: at('19:10'), partySize: 2 })).rejects.toMatchObject({
      code: 'SLOT_UNAVAILABLE',
    });
  });

  it('no deja reservar en un restaurante sin publicar', async () => {
    service = build({ ...profile, isPublished: false });
    await expect(service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 })).rejects.toMatchObject({
      code: 'RESTAURANT_NOT_FOUND',
    });
  });

  it('no deja tener dos reservas que se cruzan', async () => {
    await service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 });
    await expect(service.book(ana, { restaurantId: 'r1', startsAt: at('19:30'), partySize: 2 })).rejects.toMatchObject({
      code: 'OVERLAPPING_RESERVATION',
    });
  });

  it(`limita a ${MAX_UPCOMING_PER_CUSTOMER} reservas activas por cliente`, async () => {
    // Jueves consecutivos (el restaurante solo abre los jueves).
    const thursdays = ['2026-12-24', '2026-12-31', '2027-01-07', '2027-01-14'];
    for (const day of thursdays.slice(0, MAX_UPCOMING_PER_CUSTOMER)) {
      await service.book(ana, { restaurantId: 'r1', startsAt: new Date(`${day}T19:00:00-05:00`), partySize: 2 });
    }
    await expect(
      service.book(ana, { restaurantId: 'r1', startsAt: new Date(`${thursdays[3]}T19:00:00-05:00`), partySize: 2 }),
    ).rejects.toMatchObject({ code: 'TOO_MANY_UPCOMING_RESERVATIONS' });
  });

  it('un tercero no puede ver ni cancelar la reserva de otra persona', async () => {
    const view = await service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 });
    await expect(service.cancel({ id: 'intruso', role: 'CUSTOMER' }, view.id, 'x')).rejects.toMatchObject({
      code: 'RESERVATION_NOT_FOUND',
    });
  });

  it('el restaurante cancela y el evento indica que fue el restaurante', async () => {
    const view = await service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 2 });
    await service.cancel({ id: 'dueno', role: 'RESTAURANT_OWNER' }, view.id, 'Cierre por lluvia');
    expect(events.published.at(-1)).toMatchObject({ name: 'reservations.cancelled', cancelledByRestaurant: true });
  });

  it('al cancelar, el horario vuelve a estar disponible', async () => {
    const view = await service.book(ana, { restaurantId: 'r1', startsAt: at('19:00'), partySize: 4 });
    await service.cancel(ana, view.id, 'Cambio de planes');
    const availability = await service.availability('r1', '2026-12-24', 4);
    expect(availability.slots.map((s) => s.time)).toContain('19:00');
  });
});
