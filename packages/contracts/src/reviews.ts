import { z } from 'zod';
import { multiLine, paginationQuerySchema, uuidSchema, type Page } from './common.js';

/** Reglas de las reseñas verificadas: solo quien asistió, una por reserva y dentro de un plazo. */
export const REVIEW_RULES = {
  commentMin: 10,
  commentMax: 800,
  replyMin: 2,
  replyMax: 600,
  /** Días después de la visita en los que todavía se puede opinar. */
  windowDays: 30,
} as const;

export const ratingSchema = z.number().int().min(1, { message: 'Elige de 1 a 5 estrellas' }).max(5, { message: 'Elige de 1 a 5 estrellas' });

export const createReviewSchema = z.object({
  reservationId: uuidSchema,
  rating: ratingSchema,
  comment: multiLine(REVIEW_RULES.commentMin, REVIEW_RULES.commentMax),
});
export type CreateReviewInput = z.input<typeof createReviewSchema>;

export const reviewReplySchema = z.object({
  reply: multiLine(REVIEW_RULES.replyMin, REVIEW_RULES.replyMax),
});
export type ReviewReplyInput = z.input<typeof reviewReplySchema>;

export const reviewsQuerySchema = paginationQuerySchema.extend({
  pageSize: z.coerce.number().int().min(1).max(20).default(6),
});
export type ReviewsQuery = z.infer<typeof reviewsQuerySchema>;

/** Promedio con un decimal y cuántas reseñas lo respaldan. */
export interface RatingSummary {
  average: number;
  count: number;
}

export interface ReviewView {
  id: string;
  rating: number;
  comment: string;
  /** Nombre y la inicial del apellido ("Camila D."): nunca el nombre completo. */
  authorName: string;
  /** Fecha local de la visita (AAAA-MM-DD). */
  visitedOn: string;
  createdAt: string;
  reply: string | null;
  repliedAt: string | null;
}

export interface ReviewsPage extends Page<ReviewView> {
  summary: RatingSummary;
  /** Cuántas reseñas tiene cada calificación, de 5 a 1 estrellas. */
  distribution: [number, number, number, number, number];
}

export interface MyReviewView {
  id: string;
  reservationId: string;
  restaurantName: string;
  rating: number;
  comment: string;
  createdAt: string;
  reply: string | null;
}
