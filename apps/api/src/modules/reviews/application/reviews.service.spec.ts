import type { Page, Role } from '@qfb/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/domain/clock.js';
import { SequentialIdGenerator } from '../../../shared/domain/id-generator.js';
import { InMemoryUnitOfWork } from '../../../shared/database/transaction-context.js';
import { AuthorDirectory, ReviewedRestaurants, ReviewRepository, VisitLookup } from '../domain/ports.js';
import { alreadyReviewed, publicAuthorName, type Review, type Visit } from '../domain/review.js';
import { ReviewsService } from './reviews.service.js';

const DAY = 86_400_000;
const now = new Date('2026-12-21T15:00:00Z');
const customer = { id: 'cust-1', role: 'CUSTOMER' as Role };
const owner = { id: 'owner-1', role: 'RESTAURANT_OWNER' as Role };

const visit = (overrides: Partial<Visit> = {}): Visit => ({
  reservationId: 'res-1',
  customerId: customer.id,
  restaurantId: 'rest-1',
  restaurantName: 'Fonda La Cosecha',
  status: 'COMPLETED',
  startsAt: new Date(now.getTime() - 2 * DAY),
  ...overrides,
});

class Reviews extends ReviewRepository {
  readonly rows = new Map<string, Review>();
  async insert(review: Review) {
    if ([...this.rows.values()].some((r) => r.snapshot().reservationId === review.snapshot().reservationId)) throw alreadyReviewed();
    this.rows.set(review.id, review);
  }
  async update(review: Review) { this.rows.set(review.id, review); }
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async listByRestaurant(restaurantId: string, page: number, pageSize: number): Promise<Page<Review>> {
    const items = [...this.rows.values()].filter((r) => r.restaurantId === restaurantId);
    return { items, page, pageSize, total: items.length };
  }
  async distribution(restaurantId: string) {
    const all = [...this.rows.values()].filter((r) => r.restaurantId === restaurantId);
    return [5, 4, 3, 2, 1].map((n) => all.filter((r) => r.rating === n).length) as [number, number, number, number, number];
  }
  async listByCustomer(customerId: string) { return [...this.rows.values()].filter((r) => r.snapshot().customerId === customerId); }
}

class Visits extends VisitLookup {
  current: Visit | null = visit();
  async findVisit() { return this.current; }
}

class Restaurants extends ReviewedRestaurants {
  sum = 0;
  count = 0;
  async publishedIdBySlug(slug: string) { return slug === 'fonda-la-cosecha-filandia' ? 'rest-1' : null; }
  async canManage(restaurantId: string, actor: { id: string }) { return restaurantId === 'rest-1' && actor.id === owner.id; }
  async adjustRating(_id: string, deltaSum: number, deltaCount: number) { this.sum += deltaSum; this.count += deltaCount; }
}

class Authors extends AuthorDirectory {
  async fullName() { return 'Camila Duque Restrepo'; }
}

describe('ReviewsService', () => {
  let reviews: Reviews;
  let visits: Visits;
  let restaurants: Restaurants;
  let service: ReviewsService;

  beforeEach(() => {
    reviews = new Reviews();
    visits = new Visits();
    restaurants = new Restaurants();
    service = new ReviewsService(reviews, visits, restaurants, new Authors(), new SequentialIdGenerator(), new FixedClock(now), new InMemoryUnitOfWork());
  });

  const write = (rating = 5) => service.write(customer, { reservationId: 'res-1', rating, comment: 'La trucha estaba deliciosa y la vista increíble.' });

  it('quien asistió escribe su reseña y el promedio del restaurante se actualiza', async () => {
    await write(4);
    expect(restaurants).toMatchObject({ sum: 4, count: 1 });
    const page = await service.publicPage('fonda-la-cosecha-filandia', { page: 1, pageSize: 6 });
    expect(page.summary).toEqual({ average: 4, count: 1 });
    expect(page.distribution).toEqual([0, 1, 0, 0, 0]);
  });

  it('publica solo el nombre y la inicial del apellido', async () => {
    await write();
    const [review] = (await service.publicPage('fonda-la-cosecha-filandia', { page: 1, pageSize: 6 })).items;
    expect(review?.authorName).toBe('Camila D.');
    expect(publicAuthorName('Ana')).toBe('Ana');
  });

  it('no deja opinar sobre una reserva que no se cumplió', async () => {
    visits.current = visit({ status: 'NO_SHOW' });
    await expect(write()).rejects.toMatchObject({ code: 'REVIEW_VISIT_NOT_COMPLETED' });
    visits.current = visit({ status: 'CONFIRMED' });
    await expect(write()).rejects.toMatchObject({ code: 'REVIEW_VISIT_NOT_COMPLETED' });
    expect(restaurants.count).toBe(0);
  });

  it('la reserva de otra persona responde como si no existiera', async () => {
    visits.current = visit({ customerId: 'otra-persona' });
    await expect(write()).rejects.toMatchObject({ code: 'RESERVATION_NOT_FOUND' });
  });

  it('el plazo para opinar se cierra a los 30 días', async () => {
    visits.current = visit({ startsAt: new Date(now.getTime() - 31 * DAY) });
    await expect(write()).rejects.toMatchObject({ code: 'REVIEW_WINDOW_CLOSED' });
  });

  it('una sola reseña por visita y el promedio no cuenta el intento repetido', async () => {
    await write(5);
    await expect(write(1)).rejects.toMatchObject({ code: 'REVIEW_ALREADY_EXISTS' });
    expect(restaurants).toMatchObject({ sum: 5, count: 1 });
  });

  it('el dueño responde; otro dueño no puede', async () => {
    const mine = await write();
    const replied = await service.reply(owner, 'rest-1', mine.id, '¡Gracias por visitarnos, Camila!');
    expect(replied.reply).toBe('¡Gracias por visitarnos, Camila!');
    await expect(service.reply({ id: 'owner-2', role: 'RESTAURANT_OWNER' }, 'rest-1', mine.id, 'Hola')).rejects.toMatchObject({
      code: 'RESTAURANT_NOT_FOUND',
    });
  });
});
