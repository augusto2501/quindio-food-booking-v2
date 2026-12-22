import { Injectable } from '@nestjs/common';
import type {
  ExperienceAttendee,
  ExperienceBookingView,
  ExperienceSearch,
  ExperienceView,
  Role,
} from '@qfb/contracts';
import { Clock } from '../../../shared/domain/clock.js';
import { notFound, ruleViolation } from '../../../shared/domain/domain-error.js';
import { DomainEventPublisher } from '../../../shared/domain/events.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { UnitOfWork } from '../../../shared/database/transaction-context.js';
import { Booking, bookingNotFound, soldOut } from '../domain/booking.js';
import {
  EXPERIENCE_BOOKED,
  EXPERIENCE_BOOKING_CANCELLED,
  type ExperienceBookedEvent,
  type ExperienceBookingCancelledEvent,
} from '../domain/events.js';
import { Experience, experienceNotFound, type ExperienceDetails } from '../domain/experience.js';
import {
  AttendeeDirectory,
  BookingCodeGenerator,
  BookingRepository,
  ExperienceRepository,
  HostDirectory,
  type Host,
} from '../domain/ports.js';

interface Actor {
  id: string;
  role: Role;
}

/** Límite anti-abuso: nadie acapara cupos de experiencias que no piensa usar. */
export const MAX_UPCOMING_BOOKINGS = 5;
/** Cuántas experiencias próximas se consideran en el listado público. */
const LISTING_LIMIT = 60;

const restaurantNotFound = () => notFound('RESTAURANT_NOT_FOUND', 'Restaurante no encontrado');

@Injectable()
export class ExperiencesService {
  constructor(
    private readonly experiences: ExperienceRepository,
    private readonly bookings: BookingRepository,
    private readonly hosts: HostDirectory,
    private readonly attendees: AttendeeDirectory,
    private readonly codes: BookingCodeGenerator,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly events: DomainEventPublisher,
  ) {}

  // ── Público ────────────────────────────────────────────────────────────

  async listUpcoming(search: ExperienceSearch): Promise<ExperienceView[]> {
    const list = await this.experiences.listUpcomingPublished(this.clock.now(), { kind: search.kind, limit: LISTING_LIMIT });
    const hosts = await this.hosts.findMany(list.map((e) => e.restaurantId));
    return list
      .filter((e) => {
        const host = hosts.get(e.restaurantId);
        return host?.isPublished && (!search.municipality || host.municipality === search.municipality);
      })
      .map((e) => toView(e, hosts.get(e.restaurantId)!));
  }

  async listByRestaurantSlug(slug: string): Promise<ExperienceView[]> {
    const restaurantId = await this.hosts.publishedIdBySlug(slug);
    if (!restaurantId) throw restaurantNotFound();
    const [list, host] = await Promise.all([
      this.experiences.listUpcomingPublished(this.clock.now(), { restaurantId, limit: LISTING_LIMIT }),
      this.hosts.find(restaurantId),
    ]);
    return host ? list.map((e) => toView(e, host)) : [];
  }

  async detail(id: string): Promise<ExperienceView> {
    const experience = await this.experiences.findById(id);
    const host = experience ? await this.hosts.find(experience.restaurantId) : null;
    // Los borradores y las de restaurantes no publicados no existen para el público.
    if (!experience || !host?.isPublished || experience.status === 'DRAFT') throw experienceNotFound();
    return toView(experience, host);
  }

  // ── Cliente ────────────────────────────────────────────────────────────

  async book(customer: Actor, experienceId: string, seats: number): Promise<ExperienceBookingView> {
    const now = this.clock.now();
    const experience = await this.experiences.findById(experienceId);
    const host = experience ? await this.hosts.find(experience.restaurantId) : null;
    if (!experience || !host?.isPublished || experience.status === 'DRAFT') throw experienceNotFound();
    if (!experience.isBookable(now)) {
      throw ruleViolation('EXPERIENCE_NOT_BOOKABLE', 'Esta experiencia ya no recibe inscripciones.');
    }
    if ((await this.bookings.countUpcomingByCustomer(customer.id, now)) >= MAX_UPCOMING_BOOKINGS) {
      throw ruleViolation(
        'TOO_MANY_EXPERIENCE_BOOKINGS',
        `Puedes tener máximo ${MAX_UPCOMING_BOOKINGS} experiencias próximas a la vez.`,
      );
    }

    const booking = Booking.confirm({
      id: this.ids.next(),
      code: this.codes.next(),
      experienceId,
      customerId: customer.id,
      seats,
      unitPriceCop: experience.priceCop,
      now,
    });
    // Cupos e inscripción en la misma transacción: si la inscripción falla
    // (ya estaba inscrito), los cupos se devuelven solos con el rollback.
    await this.uow.run(async () => {
      if (!(await this.experiences.takeSeats(experienceId, seats, now))) {
        const fresh = await this.experiences.findById(experienceId);
        throw soldOut(fresh?.seatsLeft ?? 0);
      }
      await this.bookings.insert(booking);
      this.events.publishAfterCommit({
        ...facts(booking, experience, host),
        name: EXPERIENCE_BOOKED,
        occurredAt: now.toISOString(),
      } satisfies ExperienceBookedEvent);
    });
    return toBookingView(booking, experience, host, now);
  }

  async mine(customer: Actor): Promise<ExperienceBookingView[]> {
    const now = this.clock.now();
    const bookings = await this.bookings.listByCustomer(customer.id);
    const experiences = new Map<string, Experience>();
    for (const b of bookings) {
      if (!experiences.has(b.experienceId)) {
        const e = await this.experiences.findById(b.experienceId);
        if (e) experiences.set(e.id, e);
      }
    }
    const hosts = await this.hosts.findMany([...experiences.values()].map((e) => e.restaurantId));
    return bookings.flatMap((b) => {
      const e = experiences.get(b.experienceId);
      const host = e && hosts.get(e.restaurantId);
      return e && host ? [toBookingView(b, e, host, now)] : [];
    });
  }

  async cancelBooking(customer: Actor, bookingId: string): Promise<ExperienceBookingView> {
    const now = this.clock.now();
    const booking = await this.bookings.findById(bookingId);
    if (!booking || booking.customerId !== customer.id) throw bookingNotFound();
    const experience = await this.experiences.findById(booking.experienceId);
    const host = experience ? await this.hosts.find(experience.restaurantId) : null;
    if (!experience || !host) throw bookingNotFound();

    const cancelled = booking.cancelByCustomer(experience.startsAt, now);
    await this.uow.run(async () => {
      await this.bookings.update(cancelled);
      await this.experiences.releaseSeats(experience.id, cancelled.seats);
      this.events.publishAfterCommit({
        ...facts(cancelled, experience, host),
        name: EXPERIENCE_BOOKING_CANCELLED,
        occurredAt: now.toISOString(),
        cancelledByHost: false,
      } satisfies ExperienceBookingCancelledEvent);
    });
    return toBookingView(cancelled, experience, host, now);
  }

  // ── Restaurante ────────────────────────────────────────────────────────

  async listForOwner(actor: Actor, restaurantId: string): Promise<ExperienceView[]> {
    const host = await this.managedHost(actor, restaurantId);
    return (await this.experiences.listByRestaurant(restaurantId)).map((e) => toView(e, host));
  }

  async create(actor: Actor, restaurantId: string, details: ExperienceDetails): Promise<ExperienceView> {
    const host = await this.managedHost(actor, restaurantId);
    const experience = Experience.create({ id: this.ids.next(), restaurantId, details, now: this.clock.now() });
    await this.experiences.insert(experience);
    return toView(experience, host);
  }

  async update(actor: Actor, restaurantId: string, experienceId: string, details: ExperienceDetails): Promise<ExperienceView> {
    const { host, experience } = await this.managedExperience(actor, restaurantId, experienceId);
    const updated = experience.update(details, this.clock.now());
    await this.experiences.update(updated);
    return toView(updated, host);
  }

  async publish(actor: Actor, restaurantId: string, experienceId: string): Promise<ExperienceView> {
    const { host, experience } = await this.managedExperience(actor, restaurantId, experienceId);
    if (!host.isPublished) {
      throw ruleViolation('RESTAURANT_NOT_PUBLISHED', 'Publica primero el restaurante para anunciar experiencias.');
    }
    const published = experience.publish(this.clock.now());
    await this.experiences.update(published);
    return toView(published, host);
  }

  /** Cancela la experiencia y todas sus inscripciones activas; cada persona recibe un correo. */
  async cancel(actor: Actor, restaurantId: string, experienceId: string): Promise<ExperienceView> {
    const now = this.clock.now();
    const { host, experience } = await this.managedExperience(actor, restaurantId, experienceId);
    const cancelled = experience.cancel(now);
    await this.uow.run(async () => {
      await this.experiences.update(cancelled);
      for (const booking of await this.bookings.listByExperience(experienceId)) {
        if (booking.status !== 'CONFIRMED') continue;
        const dropped = booking.cancelByHost(now);
        await this.bookings.update(dropped);
        await this.experiences.releaseSeats(experienceId, dropped.seats);
        this.events.publishAfterCommit({
          ...facts(dropped, cancelled, host),
          name: EXPERIENCE_BOOKING_CANCELLED,
          occurredAt: now.toISOString(),
          cancelledByHost: true,
        } satisfies ExperienceBookingCancelledEvent);
      }
    });
    const fresh = await this.experiences.findById(experienceId);
    return toView(fresh ?? cancelled, host);
  }

  async attendeesOf(actor: Actor, restaurantId: string, experienceId: string): Promise<ExperienceAttendee[]> {
    await this.managedExperience(actor, restaurantId, experienceId);
    const bookings = await this.bookings.listByExperience(experienceId);
    const people = await this.attendees.find(bookings.map((b) => b.customerId));
    return bookings.map((b) => {
      const s = b.snapshot();
      const person = people.get(s.customerId);
      return {
        bookingId: s.id,
        code: s.code,
        name: person?.fullName ?? 'Cliente',
        phone: person?.phone ?? '',
        seats: s.seats,
        status: s.status,
      };
    });
  }

  /** Quien no gestiona el restaurante no sabe si existe. */
  private async managedHost(actor: Actor, restaurantId: string): Promise<Host> {
    const host = (await this.hosts.canManage(restaurantId, actor)) ? await this.hosts.find(restaurantId) : null;
    if (!host) throw restaurantNotFound();
    return host;
  }

  private async managedExperience(actor: Actor, restaurantId: string, experienceId: string) {
    const host = await this.managedHost(actor, restaurantId);
    const experience = await this.experiences.findById(experienceId);
    if (!experience || experience.restaurantId !== restaurantId) throw experienceNotFound();
    return { host, experience };
  }
}

function toView(e: Experience, host: Host): ExperienceView {
  const s = e.snapshot();
  return {
    id: s.id,
    title: s.title,
    kind: s.kind,
    description: s.description,
    startsAt: s.startsAt.toISOString(),
    endsAt: e.endsAt.toISOString(),
    durationMinutes: s.durationMinutes,
    capacity: s.capacity,
    seatsLeft: e.seatsLeft,
    priceCop: s.priceCop,
    photo: s.photo,
    status: s.status,
    host: { id: host.id, slug: host.slug, name: host.name, municipality: host.municipality },
  };
}

function toBookingView(b: Booking, e: Experience, host: Host, now: Date): ExperienceBookingView {
  const s = b.snapshot();
  const view = toView(e, host);
  return {
    id: s.id,
    code: s.code,
    seats: s.seats,
    totalCop: b.totalCop,
    status: s.status,
    canCancel: b.canBeCancelledByCustomer(e.startsAt, now),
    createdAt: s.createdAt.toISOString(),
    experience: {
      id: view.id,
      title: view.title,
      kind: view.kind,
      startsAt: view.startsAt,
      endsAt: view.endsAt,
      photo: view.photo,
      host: view.host,
    },
  };
}

function facts(b: Booking, e: Experience, host: Host) {
  const s = b.snapshot();
  return {
    bookingId: s.id,
    code: s.code,
    customerId: s.customerId,
    experienceTitle: e.title,
    restaurantName: host.name,
    startsAt: e.startsAt.toISOString(),
    seats: s.seats,
    totalCop: b.totalCop,
  };
}
