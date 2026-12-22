import type { ExperienceKind, Role } from '@qfb/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/domain/clock.js';
import type { DomainEvent } from '../../../shared/domain/events.js';
import { DomainEventPublisher } from '../../../shared/domain/events.js';
import { SequentialIdGenerator } from '../../../shared/domain/id-generator.js';
import { InMemoryUnitOfWork } from '../../../shared/database/transaction-context.js';
import { alreadyBooked, Booking } from '../domain/booking.js';
import { Experience, type ExperienceDetails } from '../domain/experience.js';
import {
  AttendeeDirectory,
  BookingCodeGenerator,
  BookingRepository,
  ExperienceRepository,
  HostDirectory,
  type Host,
} from '../domain/ports.js';
import { ExperiencesService, MAX_UPCOMING_BOOKINGS } from './experiences.service.js';

const HOUR = 3_600_000;
const now = new Date('2026-12-21T15:00:00Z');
const owner = { id: 'owner-1', role: 'RESTAURANT_OWNER' as Role };
const ana = { id: 'ana', role: 'CUSTOMER' as Role };
const luis = { id: 'luis', role: 'CUSTOMER' as Role };

const host: Host = { id: 'rest-1', slug: 'hacienda', name: 'Hacienda Mirador', municipality: 'Circasia', ownerId: owner.id, isPublished: true };

const details = (overrides: Partial<ExperienceDetails> = {}): ExperienceDetails => ({
  title: 'Cata de cafés de origen',
  kind: 'Cata de café' as ExperienceKind,
  description: 'Recorrido por cinco cafés de la finca con el tostador, de la cereza a la taza.',
  startsAt: new Date(now.getTime() + 72 * HOUR),
  durationMinutes: 120,
  capacity: 4,
  priceCop: 85000,
  photo: 'granos-cafe',
  ...overrides,
});

/** Simula el UPDATE condicional de la base: ocupa cupos solo si alcanzan. */
class Experiences extends ExperienceRepository {
  readonly rows = new Map<string, Experience>();
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async listUpcomingPublished(from: Date) {
    return [...this.rows.values()].filter((e) => e.status === 'PUBLISHED' && e.startsAt > from);
  }
  async listByRestaurant(restaurantId: string) { return [...this.rows.values()].filter((e) => e.restaurantId === restaurantId); }
  async insert(e: Experience) { this.rows.set(e.id, e); }
  async update(e: Experience) {
    const seatsTaken = this.rows.get(e.id)?.snapshot().seatsTaken ?? 0;
    this.rows.set(e.id, Experience.restore({ ...e.snapshot(), seatsTaken }));
  }
  async takeSeats(id: string, seats: number, at: Date) {
    const e = this.rows.get(id);
    if (!e || !e.isBookable(at) || e.seatsLeft < seats) return false;
    this.rows.set(id, Experience.restore({ ...e.snapshot(), seatsTaken: e.snapshot().seatsTaken + seats }));
    return true;
  }
  async releaseSeats(id: string, seats: number) {
    const e = this.rows.get(id)!;
    this.rows.set(id, Experience.restore({ ...e.snapshot(), seatsTaken: Math.max(0, e.snapshot().seatsTaken - seats) }));
  }
}

class Bookings extends BookingRepository {
  readonly rows = new Map<string, Booking>();
  async insert(b: Booking) {
    const active = [...this.rows.values()].some(
      (x) => x.experienceId === b.experienceId && x.customerId === b.customerId && x.status === 'CONFIRMED',
    );
    if (active) throw alreadyBooked();
    this.rows.set(b.id, b);
  }
  async update(b: Booking) { this.rows.set(b.id, b); }
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async listByCustomer(customerId: string) { return [...this.rows.values()].filter((b) => b.customerId === customerId); }
  async listByExperience(experienceId: string) { return [...this.rows.values()].filter((b) => b.experienceId === experienceId); }
  async countUpcomingByCustomer(customerId: string) {
    return [...this.rows.values()].filter((b) => b.customerId === customerId && b.status === 'CONFIRMED').length;
  }
}

class Hosts extends HostDirectory {
  async find(id: string) { return id === host.id ? host : null; }
  async findMany() { return new Map([[host.id, host]]); }
  async publishedIdBySlug(slug: string) { return slug === host.slug ? host.id : null; }
  async canManage(restaurantId: string, actor: { id: string }) { return restaurantId === host.id && actor.id === owner.id; }
}

class People extends AttendeeDirectory {
  async find(ids: readonly string[]) { return new Map(ids.map((id) => [id, { fullName: id.toUpperCase(), phone: '3105550000' }])); }
}

class Codes extends BookingCodeGenerator {
  private n = 0;
  next() { return `EXP-AAAAA${++this.n}`; }
}

class Events extends DomainEventPublisher {
  readonly published: DomainEvent[] = [];
  publishAfterCommit<E extends DomainEvent>(event: E) { this.published.push(event); }
}

describe('ExperiencesService', () => {
  let experiences: Experiences;
  let bookings: Bookings;
  let events: Events;
  let clock: FixedClock;
  let service: ExperiencesService;

  beforeEach(() => {
    experiences = new Experiences();
    bookings = new Bookings();
    events = new Events();
    clock = new FixedClock(now);
    service = new ExperiencesService(experiences, bookings, new Hosts(), new People(), new Codes(), new SequentialIdGenerator(), clock, new InMemoryUnitOfWork(), events);
  });

  const published = async (overrides: Partial<ExperienceDetails> = {}) => {
    const created = await service.create(owner, host.id, details(overrides));
    return service.publish(owner, host.id, created.id);
  };

  it('el borrador no es público hasta publicarlo', async () => {
    const draft = await service.create(owner, host.id, details());
    await expect(service.detail(draft.id)).rejects.toMatchObject({ code: 'EXPERIENCE_NOT_FOUND' });
    await service.publish(owner, host.id, draft.id);
    expect((await service.listUpcoming({})).map((e) => e.title)).toEqual(['Cata de cafés de origen']);
  });

  it('inscribirse descuenta cupos, calcula el total y avisa por correo', async () => {
    const exp = await published();
    const booking = await service.book(ana, exp.id, 3);
    expect(booking).toMatchObject({ seats: 3, totalCop: 255000, status: 'CONFIRMED', canCancel: true });
    expect((await service.detail(exp.id)).seatsLeft).toBe(1);
    expect(events.published.map((e) => e.name)).toEqual(['experiences.booked']);
  });

  it('nunca vende más cupos de los que hay', async () => {
    const exp = await published();
    await service.book(ana, exp.id, 3);
    await expect(service.book(luis, exp.id, 2)).rejects.toMatchObject({ code: 'EXPERIENCE_SOLD_OUT', message: 'Solo queda 1 cupo.' });
    expect((await service.detail(exp.id)).seatsLeft).toBe(1);
  });

  it('una inscripción activa por persona', async () => {
    const exp = await published();
    await service.book(ana, exp.id, 1);
    await expect(service.book(ana, exp.id, 1)).rejects.toMatchObject({ code: 'EXPERIENCE_ALREADY_BOOKED' });
  });

  it('limita cuántas experiencias próximas puede tener una persona', async () => {
    for (let i = 0; i < MAX_UPCOMING_BOOKINGS; i++) {
      const exp = await published({ title: `Experiencia número ${i}` });
      await service.book(ana, exp.id, 1);
    }
    const extra = await published({ title: 'Una experiencia más' });
    await expect(service.book(ana, extra.id, 1)).rejects.toMatchObject({ code: 'TOO_MANY_EXPERIENCE_BOOKINGS' });
  });

  it('el cliente cancela hasta 24 horas antes y libera sus cupos', async () => {
    const exp = await published();
    const booking = await service.book(ana, exp.id, 2);
    const cancelled = await service.cancelBooking(ana, booking.id);
    expect(cancelled.status).toBe('CANCELLED');
    expect((await service.detail(exp.id)).seatsLeft).toBe(4);
  });

  it('a menos de 24 horas ya no se cancela en línea', async () => {
    const exp = await published({ startsAt: new Date(now.getTime() + 30 * HOUR) });
    const booking = await service.book(ana, exp.id, 1);
    clock = new FixedClock(new Date(now.getTime() + 8 * HOUR));
    service = new ExperiencesService(experiences, bookings, new Hosts(), new People(), new Codes(), new SequentialIdGenerator(), clock, new InMemoryUnitOfWork(), events);
    await expect(service.cancelBooking(ana, booking.id)).rejects.toMatchObject({ code: 'EXPERIENCE_CANCELLATION_WINDOW_CLOSED' });
  });

  it('nadie cancela la inscripción de otra persona', async () => {
    const exp = await published();
    const booking = await service.book(ana, exp.id, 1);
    await expect(service.cancelBooking(luis, booking.id)).rejects.toMatchObject({ code: 'EXPERIENCE_BOOKING_NOT_FOUND' });
  });

  it('si el restaurante cancela, caen todas las inscripciones y se avisa a cada persona', async () => {
    const exp = await published();
    await service.book(ana, exp.id, 1);
    await service.book(luis, exp.id, 2);
    events.published.length = 0;
    const cancelled = await service.cancel(owner, host.id, exp.id);
    expect(cancelled).toMatchObject({ status: 'CANCELLED', seatsLeft: 4 });
    expect([...bookings.rows.values()].every((b) => b.status === 'CANCELLED')).toBe(true);
    expect(events.published).toHaveLength(2);
    expect(events.published.every((e) => (e as unknown as { cancelledByHost: boolean }).cancelledByHost)).toBe(true);
  });

  it('con cupos vendidos no se baja la capacidad ni se mueve la fecha', async () => {
    const exp = await published();
    await service.book(ana, exp.id, 3);
    await expect(service.update(owner, host.id, exp.id, details({ capacity: 2 }))).rejects.toMatchObject({
      code: 'EXPERIENCE_CAPACITY_BELOW_BOOKED',
    });
    await expect(
      service.update(owner, host.id, exp.id, details({ startsAt: new Date(now.getTime() + 96 * HOUR) })),
    ).rejects.toMatchObject({ code: 'EXPERIENCE_HAS_BOOKINGS' });
  });

  it('no se programa con menos de 2 horas de anticipación', async () => {
    await expect(service.create(owner, host.id, details({ startsAt: new Date(now.getTime() + HOUR) }))).rejects.toMatchObject({
      code: 'EXPERIENCE_TOO_SOON',
    });
  });

  it('otro dueño no ve ni toca las experiencias del restaurante', async () => {
    const exp = await published();
    const stranger = { id: 'owner-2', role: 'RESTAURANT_OWNER' as Role };
    await expect(service.listForOwner(stranger, host.id)).rejects.toMatchObject({ code: 'RESTAURANT_NOT_FOUND' });
    await expect(service.attendeesOf(stranger, host.id, exp.id)).rejects.toMatchObject({ code: 'RESTAURANT_NOT_FOUND' });
  });
});
