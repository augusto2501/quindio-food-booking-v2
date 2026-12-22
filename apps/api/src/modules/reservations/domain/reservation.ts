import { BOOKING_RULES, type ReservationStatus, type Role } from '@qfb/contracts';
import { forbidden, ruleViolation } from '../../../shared/domain/domain-error.js';

const MINUTE_MS = 60_000;

export interface Actor {
  id: string;
  role: Role;
}

export interface StatusChange {
  status: ReservationStatus;
  actorId: string;
  actorRole: Role;
  reason: string | null;
  at: Date;
}

export interface ReservationProps {
  id: string;
  code: string;
  restaurantId: string;
  restaurantName: string;
  tableId: string;
  tableLabel: string;
  customerId: string;
  partySize: number;
  startsAt: Date;
  endsAt: Date;
  status: ReservationStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agregado Reserva con su máquina de estados:
 *   CONFIRMED → CANCELLED (cliente hasta 2 h antes; restaurante antes de la hora)
 *   CONFIRMED → COMPLETED | NO_SHOW (restaurante, desde la hora de la reserva)
 * Cada transición deja un registro en el historial (trazabilidad).
 */
export class Reservation {
  private constructor(
    private readonly props: Readonly<ReservationProps>,
    /** Cambio pendiente de guardar en el historial. */
    readonly pendingChange: StatusChange | null,
  ) {}

  static restore(props: ReservationProps): Reservation {
    return new Reservation(props, null);
  }

  static confirm(input: Omit<ReservationProps, 'status' | 'createdAt' | 'updatedAt'> & { now: Date; actor: Actor }): Reservation {
    const { now, actor, ...rest } = input;
    return new Reservation(
      { ...rest, status: 'CONFIRMED', createdAt: now, updatedAt: now },
      { status: 'CONFIRMED', actorId: actor.id, actorRole: actor.role, reason: null, at: now },
    );
  }

  get id(): string { return this.props.id; }
  get code(): string { return this.props.code; }
  get restaurantId(): string { return this.props.restaurantId; }
  get customerId(): string { return this.props.customerId; }
  get status(): ReservationStatus { return this.props.status; }
  get startsAt(): Date { return this.props.startsAt; }

  snapshot(): Readonly<ReservationProps> {
    return this.props;
  }

  /** ¿Puede este actor cancelarla ahora? `managesRestaurant` lo decide el módulo de restaurantes. */
  canBeCancelledBy(actor: Actor, now: Date, managesRestaurant: boolean): boolean {
    if (this.props.status !== 'CONFIRMED') return false;
    const minutesLeft = (this.props.startsAt.getTime() - now.getTime()) / MINUTE_MS;
    if (managesRestaurant) return minutesLeft > 0;
    return actor.id === this.props.customerId && minutesLeft >= BOOKING_RULES.customerCancelUntilMinutes;
  }

  cancel(actor: Actor, now: Date, reason: string, managesRestaurant: boolean): Reservation {
    if (this.props.status !== 'CONFIRMED') {
      throw ruleViolation('RESERVATION_NOT_ACTIVE', 'Esta reserva ya no está activa');
    }
    if (!managesRestaurant && actor.id !== this.props.customerId) {
      throw forbidden('NOT_YOUR_RESERVATION', 'No puedes cancelar esta reserva');
    }
    if (!this.canBeCancelledBy(actor, now, managesRestaurant)) {
      throw ruleViolation(
        'CANCELLATION_WINDOW_CLOSED',
        managesRestaurant
          ? 'La reserva ya empezó; márcala como cumplida o como inasistencia'
          : `Solo puedes cancelar hasta ${BOOKING_RULES.customerCancelUntilMinutes / 60} horas antes. Llama al restaurante.`,
      );
    }
    return this.transition('CANCELLED', actor, now, reason);
  }

  /** El restaurante cierra la reserva cuando ya llegó la hora. */
  close(outcome: 'COMPLETED' | 'NO_SHOW', actor: Actor, now: Date): Reservation {
    if (this.props.status !== 'CONFIRMED') {
      throw ruleViolation('RESERVATION_NOT_ACTIVE', 'Esta reserva ya no está activa');
    }
    if (now < this.props.startsAt) {
      throw ruleViolation('RESERVATION_NOT_STARTED', 'Todavía no es la hora de la reserva');
    }
    return this.transition(outcome, actor, now, null);
  }

  private transition(status: ReservationStatus, actor: Actor, now: Date, reason: string | null): Reservation {
    return new Reservation(
      { ...this.props, status, updatedAt: now },
      { status, actorId: actor.id, actorRole: actor.role, reason, at: now },
    );
  }
}
