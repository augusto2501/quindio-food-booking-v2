import { EXPERIENCE_RULES, type ExperienceKind, type ExperienceStatus } from '@qfb/contracts';
import { notFound, ruleViolation } from '../../../shared/domain/domain-error.js';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export interface ExperienceDetails {
  title: string;
  kind: ExperienceKind;
  description: string;
  startsAt: Date;
  durationMinutes: number;
  capacity: number;
  priceCop: number;
  photo: string | null;
}

export interface ExperienceProps extends ExperienceDetails {
  id: string;
  restaurantId: string;
  status: ExperienceStatus;
  /** Lo modifica solo el repositorio con incrementos atómicos (reservar / liberar cupos). */
  seatsTaken: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agregado Experiencia (cata, cena maridada, clase…): cupos limitados con
 * fecha y precio. Ciclo de vida: DRAFT → PUBLISHED → CANCELLED.
 */
export class Experience {
  private constructor(private readonly props: Readonly<ExperienceProps>) {}

  static restore(props: ExperienceProps): Experience {
    return new Experience(props);
  }

  static create(input: { id: string; restaurantId: string; details: ExperienceDetails; now: Date }): Experience {
    assertSchedule(input.details.startsAt, input.now);
    return new Experience({
      ...input.details,
      id: input.id,
      restaurantId: input.restaurantId,
      status: 'DRAFT',
      seatsTaken: 0,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get id(): string { return this.props.id; }
  get restaurantId(): string { return this.props.restaurantId; }
  get status(): ExperienceStatus { return this.props.status; }
  get startsAt(): Date { return this.props.startsAt; }
  get endsAt(): Date { return new Date(this.props.startsAt.getTime() + this.props.durationMinutes * MINUTE_MS); }
  get priceCop(): number { return this.props.priceCop; }
  get title(): string { return this.props.title; }
  get seatsLeft(): number { return this.props.capacity - this.props.seatsTaken; }

  snapshot(): Readonly<ExperienceProps> {
    return this.props;
  }

  /** ¿Se puede reservar ahora? Publicada y sin haber empezado. */
  isBookable(now: Date): boolean {
    return this.props.status === 'PUBLISHED' && this.props.startsAt > now;
  }

  update(details: ExperienceDetails, now: Date): Experience {
    this.assertNotClosed(now);
    if (details.capacity < this.props.seatsTaken) {
      throw ruleViolation(
        'EXPERIENCE_CAPACITY_BELOW_BOOKED',
        `Ya hay ${this.props.seatsTaken} cupos reservados: la capacidad no puede ser menor.`,
      );
    }
    const moved = details.startsAt.getTime() !== this.props.startsAt.getTime();
    if (moved && this.props.seatsTaken > 0) {
      throw ruleViolation(
        'EXPERIENCE_HAS_BOOKINGS',
        'Ya hay personas inscritas: para cambiar la fecha, cancela esta experiencia y crea otra.',
      );
    }
    if (moved) assertSchedule(details.startsAt, now);
    return new Experience({ ...this.props, ...details, updatedAt: now });
  }

  publish(now: Date): Experience {
    if (this.props.status !== 'DRAFT') {
      throw ruleViolation('EXPERIENCE_NOT_DRAFT', 'Solo se publican experiencias en borrador.');
    }
    assertSchedule(this.props.startsAt, now);
    return new Experience({ ...this.props, status: 'PUBLISHED', updatedAt: now });
  }

  /** Cancela la experiencia; el servicio cancela también las inscripciones y avisa a cada persona. */
  cancel(now: Date): Experience {
    this.assertNotClosed(now);
    return new Experience({ ...this.props, status: 'CANCELLED', updatedAt: now });
  }

  private assertNotClosed(now: Date): void {
    if (this.props.status === 'CANCELLED') {
      throw ruleViolation('EXPERIENCE_CANCELLED', 'Esta experiencia fue cancelada.');
    }
    if (this.props.startsAt <= now) {
      throw ruleViolation('EXPERIENCE_ALREADY_STARTED', 'Esta experiencia ya empezó o terminó.');
    }
  }
}

/** Con al menos 2 horas de anticipación y como máximo a 6 meses. */
function assertSchedule(startsAt: Date, now: Date): void {
  const lead = startsAt.getTime() - now.getTime();
  if (lead < EXPERIENCE_RULES.minLeadMinutes * MINUTE_MS) {
    throw ruleViolation('EXPERIENCE_TOO_SOON', 'Programa la experiencia con al menos 2 horas de anticipación.');
  }
  if (lead > EXPERIENCE_RULES.maxAheadDays * DAY_MS) {
    throw ruleViolation('EXPERIENCE_TOO_FAR', 'Programa la experiencia dentro de los próximos 6 meses.');
  }
}

export const experienceNotFound = () => notFound('EXPERIENCE_NOT_FOUND', 'Experiencia no encontrada');
