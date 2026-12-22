import { Logger, type INestApplicationContext } from '@nestjs/common';
import type { OwnerRestaurant } from '@qfb/contracts';
import { Clock } from '../shared/domain/clock.js';
import type { Actor } from '../modules/restaurants/application/restaurant-management.service.js';
import { ReservationsService } from '../modules/reservations/application/reservations.service.js';
import { ReservationRepository } from '../modules/reservations/domain/ports.js';
import { ReviewsService } from '../modules/reviews/application/reviews.service.js';
import { ExperiencesService } from '../modules/experiences/application/experiences.service.js';
import { DEMO_EXPERIENCES, OWNER_REPLIES, REVIEW_TEXTS } from './demo-history.js';

const logger = new Logger('SeedHistory');
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const HISTORY_DAYS = 58;
const PARTY_SIZES = [2, 2, 2, 2, 3, 4, 4, 5, 6];

/** Pseudoaleatorio con semilla: la demo sale igual en cada instalación. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const pick = <T>(list: readonly T[], rnd: () => number): T => list[Math.floor(rnd() * list.length)] as T;

/** Fecha local de Colombia (YYYY-MM-DD) desplazada `days` días desde `from`. */
const colombianDate = (from: Date, days: number) => new Date(from.getTime() - 5 * HOUR_MS + days * DAY_MS).toISOString().slice(0, 10);

/**
 * Reemplaza temporalmente la hora del reloj compartido. Los casos de uso
 * siguen aplicando todas sus reglas (anticipación, cierre después de la
 * hora, plazo de la reseña), solo que "en el pasado".
 */
function travel(clock: Clock): { to(date: Date): void; restore(): void } {
  const original = clock.now.bind(clock);
  return {
    to(date) {
      clock.now = () => new Date(date);
    },
    restore() {
      clock.now = original;
    },
  };
}

export interface HistoryContext {
  restaurants: OwnerRestaurant[];
  ownerOf: (restaurant: OwnerRestaurant) => Actor;
  guests: Actor[];
}

/** Reservas cerradas de los últimos ~2 meses, con reseñas y respuestas, para estadísticas y calificaciones. */
export async function seedHistory(app: INestApplicationContext, ctx: HistoryContext): Promise<void> {
  const reservations = app.get(ReservationsService);
  const repository = app.get(ReservationRepository);
  const reviews = app.get(ReviewsService);
  const clock = app.get(Clock);
  const realNow = clock.now();
  const time = travel(clock);
  let guestTurn = 0;

  try {
    for (const [index, restaurant] of ctx.restaurants.entries()) {
      const past = await repository.listByRestaurant(restaurant.id, new Date(realNow.getTime() - (HISTORY_DAYS + 5) * DAY_MS), realNow);
      if (past.length > 0) continue; // ya tiene historial: idempotente

      const owner = ctx.ownerOf(restaurant);
      const rnd = seededRandom(1000 + index);
      const popularity = 0.7 + rnd() * 0.7;
      const bias = rnd(); // unos restaurantes salen mejor calificados que otros
      const counts = { booked: 0, reviews: 0, skipped: 0 };

      for (let daysAgo = HISTORY_DAYS; daysAgo >= 1; daysAgo--) {
        const date = colombianDate(realNow, -daysAgo);
        const weekday = new Date(`${date}T12:00:00-05:00`).getUTCDay();
        const expected = (weekday === 5 || weekday === 6 ? 2.4 : weekday === 0 ? 1.8 : 0.8) * popularity;
        const howMany = Math.floor(expected + rnd());

        for (let n = 0; n < howMany; n++) {
          const guest = ctx.guests[guestTurn++ % ctx.guests.length] as Actor;
          const partySize = pick(PARTY_SIZES, rnd);
          time.to(new Date(new Date(`${date}T09:00:00-05:00`).getTime() - 2 * DAY_MS));
          try {
            const { slots } = await reservations.availability(restaurant.id, date, partySize);
            if (slots.length === 0) continue;
            const slot = new Date(pick(slots, rnd).startsAt);
            const booked = await reservations.book(guest, { restaurantId: restaurant.id, startsAt: slot, partySize });
            counts.booked++;

            const roll = rnd();
            if (roll < 0.06) {
              time.to(new Date(slot.getTime() - DAY_MS));
              await reservations.cancel(guest, booked.id, 'Cambio de planes');
              continue;
            }
            time.to(new Date(slot.getTime() + 2 * HOUR_MS));
            const outcome = roll < 0.15 ? 'NO_SHOW' : 'COMPLETED';
            await reservations.close(owner, booked.id, outcome);
            if (outcome !== 'COMPLETED' || rnd() > 0.5) continue;

            const r = rnd();
            const rating = r < 0.5 + bias * 0.25 ? 5 : r < 0.85 + bias * 0.1 ? 4 : r < 0.95 ? 3 : r < 0.98 ? 2 : 1;
            time.to(new Date(slot.getTime() + (1 + Math.floor(rnd() * 4)) * DAY_MS));
            const review = await reviews.write(guest, { reservationId: booked.id, rating, comment: pick(REVIEW_TEXTS[rating] ?? [], rnd) });
            counts.reviews++;
            if (rnd() < 0.55 || rating <= 3) {
              time.to(new Date(slot.getTime() + 6 * DAY_MS));
              const reply = rating <= 3 ? pick(OWNER_REPLIES.slice(2), rnd) : pick(OWNER_REPLIES.slice(0, 2), rnd);
              await reviews.reply(owner, restaurant.id, review.id, reply);
            }
          } catch (error) {
            // Una franja ocupada o un cruce de horario del cliente no detiene la carga: se cuenta y se informa.
            counts.skipped++;
            if (counts.skipped <= 2) logger.warn(`${restaurant.name} ${date}: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      }
      logger.log(`Historial de ${restaurant.name}: ${counts.booked} reservas, ${counts.reviews} reseñas, ${counts.skipped} omitidas`);
    }
  } finally {
    time.restore();
  }
}

/** Experiencias publicadas con algunos cupos ya tomados. Idempotente por título. */
export async function seedExperiences(app: INestApplicationContext, ctx: HistoryContext): Promise<void> {
  const experiences = app.get(ExperiencesService);
  const now = app.get(Clock).now();
  let guestTurn = 0;

  for (const demo of DEMO_EXPERIENCES) {
    const restaurant = ctx.restaurants.find((r) => r.name === demo.restaurant);
    if (!restaurant) throw new Error(`Restaurante desconocido para la experiencia: ${demo.restaurant}`);
    const owner = ctx.ownerOf(restaurant);
    const existing = await experiences.listForOwner(owner, restaurant.id);
    if (existing.some((e) => e.title === demo.title && e.status !== 'CANCELLED')) continue;

    const startsAt = new Date(`${colombianDate(now, demo.daysAhead)}T${demo.time}:00-05:00`);
    const { restaurant: _r, daysAhead: _d, time: _t, booked, ...details } = demo;
    const created = await experiences.create(owner, restaurant.id, { ...details, startsAt });
    await experiences.publish(owner, restaurant.id, created.id);

    let remaining = booked;
    while (remaining > 0) {
      const seats = Math.min(remaining, remaining > 4 ? 2 + (remaining % 3) : remaining);
      const guest = ctx.guests[guestTurn++ % ctx.guests.length] as Actor;
      await experiences.book(guest, created.id, seats);
      remaining -= seats;
    }
    logger.log(`Experiencia publicada: ${demo.title} (${booked}/${demo.capacity} cupos tomados)`);
  }
}
