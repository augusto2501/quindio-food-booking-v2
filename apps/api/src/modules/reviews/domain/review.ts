import { REVIEW_RULES, type ReservationStatus } from '@qfb/contracts';
import { conflict, notFound, ruleViolation } from '../../../shared/domain/domain-error.js';

const DAY_MS = 86_400_000;

/** La visita tal como la ve el módulo de reseñas (viene del módulo de reservas). */
export interface Visit {
  reservationId: string;
  customerId: string;
  restaurantId: string;
  restaurantName: string;
  status: ReservationStatus;
  startsAt: Date;
}

export interface ReviewProps {
  id: string;
  reservationId: string;
  restaurantId: string;
  restaurantName: string;
  customerId: string;
  authorName: string;
  rating: number;
  comment: string;
  visitedAt: Date;
  createdAt: Date;
  reply: string | null;
  repliedAt: Date | null;
}

/**
 * Reseña verificada: solo la escribe quien fue al restaurante (el restaurante
 * marcó la reserva como cumplida), una por visita y dentro de los 30 días
 * siguientes. El texto del cliente no se edita; el restaurante puede responder.
 */
export class Review {
  private constructor(private readonly props: Readonly<ReviewProps>) {}

  static restore(props: ReviewProps): Review {
    return new Review(props);
  }

  static write(input: {
    id: string;
    visit: Visit | null;
    author: { id: string; fullName: string };
    rating: number;
    comment: string;
    now: Date;
  }): Review {
    const { visit, author, now } = input;
    // A quien no es el dueño de la reserva no se le confirma que exista.
    if (!visit || visit.customerId !== author.id) throw reservationNotFound();
    if (visit.status !== 'COMPLETED') {
      throw ruleViolation(
        'REVIEW_VISIT_NOT_COMPLETED',
        'Solo puedes opinar cuando el restaurante haya registrado tu visita.',
      );
    }
    if (now.getTime() - visit.startsAt.getTime() > REVIEW_RULES.windowDays * DAY_MS) {
      throw ruleViolation(
        'REVIEW_WINDOW_CLOSED',
        `Las reseñas se escriben dentro de los ${REVIEW_RULES.windowDays} días siguientes a la visita.`,
      );
    }
    return new Review({
      id: input.id,
      reservationId: visit.reservationId,
      restaurantId: visit.restaurantId,
      restaurantName: visit.restaurantName,
      customerId: author.id,
      authorName: publicAuthorName(author.fullName),
      rating: input.rating,
      comment: input.comment,
      visitedAt: visit.startsAt,
      createdAt: now,
      reply: null,
      repliedAt: null,
    });
  }

  get id(): string { return this.props.id; }
  get restaurantId(): string { return this.props.restaurantId; }
  get rating(): number { return this.props.rating; }

  snapshot(): Readonly<ReviewProps> {
    return this.props;
  }

  /** El restaurante responde (o corrige su respuesta). */
  reply(text: string, now: Date): Review {
    return new Review({ ...this.props, reply: text, repliedAt: now });
  }
}

/** "Camila Duque Restrepo" → "Camila D.": nunca se publica el nombre completo. */
export function publicAuthorName(fullName: string): string {
  const [first = 'Cliente', second] = fullName.trim().split(/\s+/);
  return second ? `${first} ${second.charAt(0).toLocaleUpperCase('es-CO')}.` : first;
}

export const reviewNotFound = () => notFound('REVIEW_NOT_FOUND', 'Reseña no encontrada');
export const reservationNotFound = () => notFound('RESERVATION_NOT_FOUND', 'Reserva no encontrada');
export const alreadyReviewed = () => conflict('REVIEW_ALREADY_EXISTS', 'Ya escribiste una reseña de esta visita.');
