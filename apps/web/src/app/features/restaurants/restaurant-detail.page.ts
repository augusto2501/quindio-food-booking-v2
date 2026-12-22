import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { RestaurantDetail } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { RestaurantsApi } from '../../core/api/restaurants.api';
import { formatTime, priceRange, priceSymbols, weekdayName } from '../../shared/format';
import { RestaurantCover } from '../../shared/ui/restaurant-cover';
import { Spinner } from '../../shared/ui/spinner';
import { RestaurantExperiences } from './restaurant-experiences';
import { RestaurantMenu } from './restaurant-menu';
import { RestaurantReviews } from './restaurant-reviews';
import { Stars } from '../../shared/ui/stars';
import { BookingPanel } from './booking-panel';
import { Icon } from '../../shared/ui/icon';

/** Lunes primero, como se lee un horario en Colombia. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

@Component({
  selector: 'qfb-restaurant-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RestaurantCover, BookingPanel, Spinner, RestaurantMenu, RestaurantExperiences, RestaurantReviews, Stars, Icon],
  template: `
    @if (restaurant(); as r) {
      <article>
        <header class="relative">
          <qfb-restaurant-cover class="h-[22rem] lg:h-[28rem]" [name]="r.name" [cuisine]="r.cuisine" [municipality]="r.municipality" [showText]="false" [photo]="r.coverPhoto" [priority]="true" sizes="100vw" />
          <div class="absolute inset-0 bg-gradient-to-t from-forest-900/85 via-forest-900/20 to-transparent"></div>
          <div class="absolute inset-x-0 bottom-0">
            <div class="mx-auto max-w-7xl px-5 pb-10 lg:px-8">
              <a routerLink="/restaurantes" class="inline-flex items-center gap-1.5 transition-[gap] duration-200 hover:gap-2.5 text-sm font-semibold text-cream/80 hover:text-cream"><qfb-icon name="arrow-left" /> Restaurantes</a>
              <h1 class="mt-4 max-w-3xl text-[clamp(2.4rem,1.4rem+3.5vw,4.5rem)] leading-none !text-cream">{{ r.name }}</h1>
              <p class="mt-3 text-lg text-cream/85">{{ r.cuisine }} en {{ r.municipality }}</p>
              @if (r.rating; as rating) {
                <a href="#titulo-resenas" class="mt-4 inline-flex items-center gap-2 rounded-full bg-cream/10 px-4 py-1.5 text-sm text-cream backdrop-blur-sm transition hover:bg-cream/20">
                  <qfb-stars [value]="rating.average" [size]="16" />
                  <strong>{{ rating.average.toLocaleString('es-CO', { minimumFractionDigits: 1 }) }}</strong>
                  <span class="text-cream/75">· {{ rating.count }} {{ rating.count === 1 ? 'reseña verificada' : 'reseñas verificadas' }}</span>
                </a>
              }
            </div>
          </div>
        </header>

        <div class="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 py-14 lg:grid-cols-[minmax(0,1fr)_24rem] lg:px-8">
          <!-- grid-cols-1 + min-w-0: la fila de días del panel no estira la columna en móvil -->
          <div class="min-w-0 space-y-12">
            <section aria-labelledby="titulo-sobre">
              <h2 id="titulo-sobre" class="sr-only">Sobre el lugar</h2>
              <p class="font-display text-2xl leading-relaxed text-forest-900 first-letter:float-left first-letter:mr-3 first-letter:text-7xl first-letter:leading-[0.8] first-letter:text-terracotta-600">
                {{ r.description }}
              </p>
            </section>

            <dl class="grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-3">
              <div class="bg-cream p-5"><dt class="field-label">Dirección</dt><dd class="font-semibold">{{ r.address }}</dd></div>
              <div class="bg-cream p-5"><dt class="field-label">Teléfono</dt><dd class="font-semibold"><a class="hover:text-terracotta-700" [href]="'tel:+57' + r.phone">{{ r.phone }}</a></dd></div>
              <div class="bg-cream p-5"><dt class="field-label">Precio</dt><dd><span class="font-semibold tracking-widest text-forest-700">{{ price(r.priceLevel) }}<span class="text-line">{{ price(4 - r.priceLevel) }}</span></span><span class="mt-1 block text-sm text-ink-soft">{{ range(r.priceLevel) }}</span></dd></div>
            </dl>

            <qfb-restaurant-menu [slug]="r.slug" />

            <qfb-restaurant-experiences [slug]="r.slug" />

            <section aria-labelledby="titulo-horario">
              <h2 id="titulo-horario" class="text-3xl">Horario</h2>
              <ul class="mt-5 divide-y divide-line rounded-3xl border border-line bg-cream">
                @for (day of week(); track day.weekday) {
                  <li class="flex items-center justify-between px-5 py-3.5 text-sm">
                    <span class="font-semibold">{{ day.name }}</span>
                    @if (day.period; as p) {
                      <span class="text-ink-soft">{{ time(p.opens) }} – {{ time(p.closes) }}</span>
                    } @else {
                      <span class="text-ink-soft/60">Cerrado</span>
                    }
                  </li>
                }
              </ul>
            </section>

            <qfb-restaurant-reviews [slug]="r.slug" />
          </div>
          <qfb-booking-panel class="min-w-0" [restaurant]="r" />
        </div>
      </article>
    } @else if (error()) {
      <section class="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 class="text-4xl">{{ error() }}</h1>
        <p class="mt-3 text-ink-soft">Código {{ status() }}</p>
        <a routerLink="/restaurantes" class="btn-forest mt-8">Ver restaurantes</a>
      </section>
    } @else {
      <div class="grid min-h-[50vh] place-items-center"><qfb-spinner /></div>
    }
  `,
})
export class RestaurantDetailPage {
  private readonly api = inject(RestaurantsApi);
  private readonly title = inject(Title);

  readonly slug = input.required<string>();
  protected readonly restaurant = signal<RestaurantDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly status = signal(0);
  protected readonly price = priceSymbols;
  protected readonly range = priceRange;
  protected readonly time = formatTime;

  protected readonly week = computed(() => {
    const hours = this.restaurant()?.openingHours ?? [];
    return WEEK_ORDER.map((weekday) => ({
      weekday,
      name: weekdayName(weekday),
      period: hours.find((h) => h.weekday === weekday),
    }));
  });

  constructor() {
    effect(() => void this.load(this.slug()));
  }

  private async load(slug: string): Promise<void> {
    this.restaurant.set(null);
    this.error.set(null);
    try {
      const restaurant = await this.api.detail(slug);
      this.restaurant.set(restaurant);
      this.title.setTitle(`${restaurant.name} · ${restaurant.municipality} | Quindío Food Booking`);
    } catch (e) {
      const error = toApiError(e);
      this.status.set(error.status);
      this.error.set(error.status === 404 ? 'Este restaurante no existe o ya no recibe reservas.' : error.message);
    }
  }
}
