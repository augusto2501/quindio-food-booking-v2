import { Injectable } from '@nestjs/common';
import {
  RESTAURANT_TIME_ZONE,
  type MyReviewView,
  type ReviewsPage,
  type ReviewsQuery,
  type ReviewView,
  type Role,
} from '@qfb/contracts';
import { Clock } from '../../../shared/domain/clock.js';
import { notFound } from '../../../shared/domain/domain-error.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { UnitOfWork } from '../../../shared/database/transaction-context.js';
import { AuthorDirectory, ReviewedRestaurants, ReviewRepository, VisitLookup } from '../domain/ports.js';
import { Review, reviewNotFound } from '../domain/review.js';

interface Actor {
  id: string;
  role: Role;
}

const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: RESTAURANT_TIME_ZONE });
const restaurantNotFound = () => notFound('RESTAURANT_NOT_FOUND', 'Restaurante no encontrado');

@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly visits: VisitLookup,
    private readonly restaurants: ReviewedRestaurants,
    private readonly authors: AuthorDirectory,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
  ) {}

  /** Reseña y promedio del restaurante cambian en la misma transacción: o los dos o ninguno. */
  async write(customer: Actor, input: { reservationId: string; rating: number; comment: string }): Promise<MyReviewView> {
    const [visit, fullName] = await Promise.all([
      this.visits.findVisit(input.reservationId),
      this.authors.fullName(customer.id),
    ]);
    const review = Review.write({
      id: this.ids.next(),
      visit,
      author: { id: customer.id, fullName: fullName ?? 'Cliente' },
      rating: input.rating,
      comment: input.comment,
      now: this.clock.now(),
    });
    await this.uow.run(async () => {
      await this.reviews.insert(review);
      await this.restaurants.adjustRating(review.restaurantId, review.rating, 1);
    });
    return toMine(review);
  }

  async publicPage(slug: string, query: ReviewsQuery): Promise<ReviewsPage> {
    const restaurantId = await this.restaurants.publishedIdBySlug(slug);
    if (!restaurantId) throw restaurantNotFound();
    return this.page(restaurantId, query);
  }

  async ownerPage(actor: Actor, restaurantId: string, query: ReviewsQuery): Promise<ReviewsPage> {
    await this.assertManages(actor, restaurantId);
    return this.page(restaurantId, query);
  }

  async reply(actor: Actor, restaurantId: string, reviewId: string, text: string): Promise<ReviewView> {
    await this.assertManages(actor, restaurantId);
    const review = await this.reviews.findById(reviewId);
    if (!review || review.restaurantId !== restaurantId) throw reviewNotFound();
    const replied = review.reply(text, this.clock.now());
    await this.reviews.update(replied);
    return toView(replied);
  }

  async mine(customer: Actor): Promise<MyReviewView[]> {
    return (await this.reviews.listByCustomer(customer.id)).map(toMine);
  }

  private async page(restaurantId: string, query: ReviewsQuery): Promise<ReviewsPage> {
    const [page, distribution] = await Promise.all([
      this.reviews.listByRestaurant(restaurantId, query.page, query.pageSize),
      this.reviews.distribution(restaurantId),
    ]);
    const count = distribution.reduce((a, b) => a + b, 0);
    const sum = distribution.reduce((acc, n, i) => acc + n * (5 - i), 0);
    return {
      ...page,
      items: page.items.map(toView),
      summary: { average: count === 0 ? 0 : Math.round((sum / count) * 10) / 10, count },
      distribution,
    };
  }

  /** Quien no gestiona el restaurante no sabe si existe. */
  private async assertManages(actor: Actor, restaurantId: string): Promise<void> {
    if (!(await this.restaurants.canManage(restaurantId, actor))) throw restaurantNotFound();
  }
}

function toView(review: Review): ReviewView {
  const s = review.snapshot();
  return {
    id: s.id,
    rating: s.rating,
    comment: s.comment,
    authorName: s.authorName,
    visitedOn: localDate.format(s.visitedAt),
    createdAt: s.createdAt.toISOString(),
    reply: s.reply,
    repliedAt: s.repliedAt?.toISOString() ?? null,
  };
}

function toMine(review: Review): MyReviewView {
  const s = review.snapshot();
  return {
    id: s.id,
    reservationId: s.reservationId,
    restaurantName: s.restaurantName,
    rating: s.rating,
    comment: s.comment,
    createdAt: s.createdAt.toISOString(),
    reply: s.reply,
  };
}
