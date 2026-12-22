import type { Page, Role } from '@qfb/contracts';
import type { Review, Visit } from './review.js';

export abstract class ReviewRepository {
  /** Lanza `alreadyReviewed` si esa visita ya tiene reseña (índice único). */
  abstract insert(review: Review): Promise<void>;
  abstract update(review: Review): Promise<void>;
  abstract findById(id: string): Promise<Review | null>;
  abstract listByRestaurant(restaurantId: string, page: number, pageSize: number): Promise<Page<Review>>;
  /** Cantidad de reseñas por calificación, de 5 a 1 estrellas. */
  abstract distribution(restaurantId: string): Promise<[number, number, number, number, number]>;
  abstract listByCustomer(customerId: string): Promise<Review[]>;
}

/** Capa anticorrupción hacia el módulo de reservas. */
export abstract class VisitLookup {
  abstract findVisit(reservationId: string): Promise<Visit | null>;
}

/** Capa anticorrupción hacia el módulo de restaurantes. */
export abstract class ReviewedRestaurants {
  abstract publishedIdBySlug(slug: string): Promise<string | null>;
  abstract canManage(restaurantId: string, actor: { id: string; role: Role }): Promise<boolean>;
  abstract adjustRating(restaurantId: string, deltaSum: number, deltaCount: number): Promise<void>;
}

/** Capa anticorrupción hacia el módulo de identidad. */
export abstract class AuthorDirectory {
  abstract fullName(userId: string): Promise<string | null>;
}
