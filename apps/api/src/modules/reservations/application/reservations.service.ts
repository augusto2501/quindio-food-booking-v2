import { Injectable } from '@nestjs/common';
import {
  type AvailabilityResponse,
  type OwnerReservationView,
  type ReservationView,
  type RestaurantStats,
} from '@qfb/contracts';
import { Clock } from '../../../shared/domain/clock.js';
import { DomainError } from '../../../shared/domain/domain-error.js';
import { DomainEventPublisher } from '../../../shared/domain/events.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { UnitOfWork } from '../../../shared/database/transaction-context.js';
import { computeSlots, isWithinBookingWindow } from '../domain/availability.js';
import {
  outsideBookingWindow,
  overlappingReservation,
  reservationNotFound,
  restaurantNotBookable,
  slotTaken,
  slotUnavailable,
  tooManyUpcoming,
} from '../domain/errors.js';
import {
  RESERVATION_CANCELLED,
  RESERVATION_CONFIRMED,
  type ReservationCancelledEvent,
  type ReservationConfirmedEvent,
} from '../domain/events.js';
import type { BookingProfile } from '../domain/external.js';
import { localDateOf, localDayBounds, localTimeOf } from '../domain/local-time.js';
import {
  CustomerDirectory,
  ReservationCodeGenerator,
  ReservationRepository,
  RestaurantDirectory,
} from '../domain/ports.js';
import { Reservation, type Actor } from '../domain/reservation.js';
import { addDays, buildStats } from '../domain/stats.js';
import { TableAssignmentStrategy } from '../domain/table-assignment.js';

const MINUTE_MS = 60_000;
/** Límite anti-abuso: nadie acapara mesas con reservas que no piensa usar. */
export const MAX_UPCOMING_PER_CUSTOMER = 3;

export interface BookCommand {
  restaurantId: string;
  startsAt: Date;
  partySize: number;
  notes?: string;
}

@Injectable()
export class ReservationsService {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly restaurants: RestaurantDirectory,
    private readonly customers: CustomerDirectory,
    private readonly strategy: TableAssignmentStrategy,
    private readonly codes: ReservationCodeGenerator,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly events: DomainEventPublisher,
  ) {}

  async availability(restaurantId: string, date: string, partySize: number): Promise<AvailabilityResponse> {
    const profile = await this.bookable(restaurantId);
    const slots = await this.slotsFor(profile, date, partySize);
    return {
      date,
      partySize,
      reservationMinutes: profile.reservationMinutes,
      slots: slots.map((s) => ({ startsAt: s.startsAt.toISOString(), time: localTimeOf(s.startsAt) })),
    };
  }

  async book(customer: Actor, command: BookCommand): Promise<ReservationView> {
    const now = this.clock.now();
    if (!isWithinBookingWindow(command.startsAt, now)) throw outsideBookingWindow();
    const profile = await this.bookable(command.restaurantId);
    const endsAt = new Date(command.startsAt.getTime() + profile.reservationMinutes * MINUTE_MS);

    if ((await this.reservations.countUpcomingByCustomer(customer.id, now)) >= MAX_UPCOMING_PER_CUSTOMER) {
      throw tooManyUpcoming(MAX_UPCOMING_PER_CUSTOMER);
    }
    if (await this.reservations.customerHasOverlap(customer.id, command.startsAt, endsAt)) {
      throw overlappingReservation();
    }

    const slot = (await this.slotsFor(profile, localDateOf(command.startsAt), command.partySize)).find(
      (s) => s.startsAt.getTime() === command.startsAt.getTime(),
    );
    if (!slot) throw slotUnavailable();

    // Si otra persona toma la mesa en el mismo instante, la base lo impide
    // (restricción de exclusión) y se prueba con la siguiente mejor mesa.
    for (const table of slot.tables) {
      const reservation = Reservation.confirm({
        id: this.ids.next(),
        code: this.codes.next(),
        restaurantId: profile.id,
        restaurantName: profile.name,
        tableId: table.id,
        tableLabel: table.label,
        customerId: customer.id,
        partySize: command.partySize,
        startsAt: command.startsAt,
        endsAt,
        notes: command.notes?.trim() || null,
        now,
        actor: customer,
      });
      try {
        await this.uow.run(async () => {
          await this.reservations.insert(reservation);
          this.events.publishAfterCommit(this.confirmedEvent(reservation, now));
        });
        return this.toView(reservation, customer, now, false);
      } catch (error: unknown) {
        if (error instanceof DomainError && error.code === 'RESERVATION_SLOT_TAKEN') continue;
        throw error;
      }
    }
    throw slotTaken();
  }

  async listMine(customer: Actor): Promise<ReservationView[]> {
    const now = this.clock.now();
    const list = await this.reservations.listByCustomer(customer.id);
    return list.map((r) => this.toView(r, customer, now, false));
  }

  async cancel(actor: Actor, reservationId: string, reason: string): Promise<ReservationView> {
    const now = this.clock.now();
    const current = await this.reservations.findById(reservationId);
    if (!current) throw reservationNotFound();
    const manages = await this.restaurants.canManage(current.restaurantId, actor);
    // Quien no es el cliente ni gestiona el restaurante no sabe que la reserva existe.
    if (!manages && current.customerId !== actor.id) throw reservationNotFound();

    const cancelled = current.cancel(actor, now, reason, manages);
    await this.uow.run(async () => {
      await this.reservations.update(cancelled);
      this.events.publishAfterCommit({
        ...this.facts(cancelled),
        name: RESERVATION_CANCELLED,
        occurredAt: now.toISOString(),
        cancelledByRestaurant: manages && actor.id !== current.customerId,
        reason,
      } satisfies ReservationCancelledEvent);
    });
    return this.toView(cancelled, actor, now, manages);
  }

  async close(actor: Actor, reservationId: string, outcome: 'COMPLETED' | 'NO_SHOW'): Promise<OwnerReservationView> {
    const now = this.clock.now();
    const current = await this.reservations.findById(reservationId);
    if (!current || !(await this.restaurants.canManage(current.restaurantId, actor))) throw reservationNotFound();
    const closed = current.close(outcome, actor, now);
    await this.reservations.update(closed);
    const contacts = await this.customers.contacts([closed.customerId]);
    return this.toOwnerView(closed, actor, now, contacts);
  }

  async restaurantDay(actor: Actor, restaurantId: string, date: string): Promise<OwnerReservationView[]> {
    if (!(await this.restaurants.canManage(restaurantId, actor))) throw restaurantNotBookable();
    const now = this.clock.now();
    const { from, to } = localDayBounds(date);
    const list = await this.reservations.listByRestaurant(restaurantId, from, to);
    const contacts = await this.customers.contacts(list.map((r) => r.customerId));
    return list.map((r) => this.toOwnerView(r, actor, now, contacts));
  }

  /** Indicadores del restaurante para los últimos `days` días (hoy incluido), en hora local. */
  async stats(actor: Actor, restaurantId: string, days: number): Promise<RestaurantStats> {
    if (!(await this.restaurants.canManage(restaurantId, actor))) throw restaurantNotBookable();
    const now = this.clock.now();
    const to = localDateOf(now);
    const from = addDays(to, -(days - 1));
    const [rows, upcoming] = await Promise.all([
      this.reservations.activity(restaurantId, localDayBounds(from).from, localDayBounds(to).to),
      this.reservations.countUpcomingByRestaurant(restaurantId, now),
    ]);
    return buildStats({ from, to, rows, upcoming });
  }

  private async bookable(restaurantId: string): Promise<BookingProfile> {
    const profile = await this.restaurants.bookingProfile(restaurantId);
    if (!profile || !profile.isPublished) throw restaurantNotBookable();
    return profile;
  }

  private async slotsFor(profile: BookingProfile, date: string, partySize: number) {
    const { from, to } = localDayBounds(date);
    const occupations = await this.reservations.occupations(
      profile.tables.map((t) => t.id),
      from,
      to,
    );
    return computeSlots(
      {
        date,
        partySize,
        reservationMinutes: profile.reservationMinutes,
        openingHours: profile.openingHours,
        tables: profile.tables,
        occupations,
        now: this.clock.now(),
      },
      this.strategy,
    );
  }

  private facts(r: Reservation) {
    const s = r.snapshot();
    return {
      reservationId: s.id,
      code: s.code,
      customerId: s.customerId,
      restaurantName: s.restaurantName,
      tableLabel: s.tableLabel,
      partySize: s.partySize,
      startsAt: s.startsAt.toISOString(),
    };
  }

  private confirmedEvent(r: Reservation, now: Date): ReservationConfirmedEvent {
    return { ...this.facts(r), name: RESERVATION_CONFIRMED, occurredAt: now.toISOString() };
  }

  private toView(r: Reservation, actor: Actor, now: Date, manages: boolean): ReservationView {
    const s = r.snapshot();
    return {
      id: s.id,
      code: s.code,
      restaurantId: s.restaurantId,
      restaurantName: s.restaurantName,
      tableLabel: s.tableLabel,
      partySize: s.partySize,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      status: s.status,
      notes: s.notes,
      canCancel: r.canBeCancelledBy(actor, now, manages),
      createdAt: s.createdAt.toISOString(),
    };
  }

  private toOwnerView(
    r: Reservation,
    actor: Actor,
    now: Date,
    contacts: Map<string, { fullName: string; phone: string }>,
  ): OwnerReservationView {
    const contact = contacts.get(r.customerId);
    return {
      ...this.toView(r, actor, now, true),
      customerName: contact?.fullName ?? 'Cliente',
      customerPhone: contact?.phone ?? '',
    };
  }
}
