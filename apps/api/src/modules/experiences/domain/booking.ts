import { EXPERIENCE_RULES, type ExperienceBookingStatus } from '@qfb/contracts';
import { conflict, notFound, ruleViolation } from '../../../shared/domain/domain-error.js';

const HOUR_MS = 3_600_000;

export interface BookingProps {
  id: string;
  code: string;
  experienceId: string;
  customerId: string;
  seats: number;
  /** Precio por cupo al momento de inscribirse: si el restaurante lo cambia, no afecta lo pactado. */
  unitPriceCop: number;
  status: ExperienceBookingStatus;
  createdAt: Date;
  cancelledAt: Date | null;
}

/** Inscripción de un cliente a una experiencia. */
export class Booking {
  private constructor(private readonly props: Readonly<BookingProps>) {}

  static restore(props: BookingProps): Booking {
    return new Booking(props);
  }

  static confirm(input: Omit<BookingProps, 'status' | 'cancelledAt' | 'createdAt'> & { now: Date }): Booking {
    const { now, ...rest } = input;
    return new Booking({ ...rest, status: 'CONFIRMED', createdAt: now, cancelledAt: null });
  }

  get id(): string { return this.props.id; }
  get experienceId(): string { return this.props.experienceId; }
  get customerId(): string { return this.props.customerId; }
  get seats(): number { return this.props.seats; }
  get status(): ExperienceBookingStatus { return this.props.status; }
  get totalCop(): number { return this.props.seats * this.props.unitPriceCop; }

  snapshot(): Readonly<BookingProps> {
    return this.props;
  }

  canBeCancelledByCustomer(experienceStartsAt: Date, now: Date): boolean {
    return (
      this.props.status === 'CONFIRMED' &&
      experienceStartsAt.getTime() - now.getTime() >= EXPERIENCE_RULES.customerCancelUntilHours * HOUR_MS
    );
  }

  /** El cliente cancela hasta 24 h antes. */
  cancelByCustomer(experienceStartsAt: Date, now: Date): Booking {
    if (this.props.status !== 'CONFIRMED') {
      throw ruleViolation('EXPERIENCE_BOOKING_NOT_ACTIVE', 'Esta inscripción ya no está activa.');
    }
    if (!this.canBeCancelledByCustomer(experienceStartsAt, now)) {
      throw ruleViolation(
        'EXPERIENCE_CANCELLATION_WINDOW_CLOSED',
        `Solo puedes cancelar hasta ${EXPERIENCE_RULES.customerCancelUntilHours} horas antes. Llama al restaurante.`,
      );
    }
    return this.cancelled(now);
  }

  /** Cuando el restaurante cancela la experiencia, caen todas las inscripciones activas. */
  cancelByHost(now: Date): Booking {
    return this.cancelled(now);
  }

  private cancelled(now: Date): Booking {
    return new Booking({ ...this.props, status: 'CANCELLED', cancelledAt: now });
  }
}

export const bookingNotFound = () => notFound('EXPERIENCE_BOOKING_NOT_FOUND', 'Inscripción no encontrada');
export const alreadyBooked = () =>
  conflict('EXPERIENCE_ALREADY_BOOKED', 'Ya tienes una inscripción activa en esta experiencia.');
export const soldOut = (left: number) =>
  ruleViolation(
    'EXPERIENCE_SOLD_OUT',
    left === 0 ? 'Los cupos se agotaron.' : left === 1 ? 'Solo queda 1 cupo.' : `Solo quedan ${left} cupos.`,
  );
