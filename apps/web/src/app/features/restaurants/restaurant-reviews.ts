import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import type { ReviewsPage, ReviewView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReviewsApi } from '../../core/api/reviews.api';
import { formatMonthYear } from '../../shared/format';
import { Icon } from '../../shared/ui/icon';
import { Stars } from '../../shared/ui/stars';

/** Reseñas verificadas: resumen con distribución y la lista paginada ("ver más"). */
@Component({
  selector: 'qfb-restaurant-reviews',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block empty:hidden' },
  imports: [Stars, Icon],
  template: `
    <section aria-labelledby="titulo-resenas">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-resenas" class="text-3xl">Reseñas verificadas</h2>
          <p class="mt-2 text-sm text-ink-soft">Solo opina quien vino con una reserva</p>
        </div>
      </div>

      @if (error()) {
        <p class="mt-5 text-sm text-terracotta-700" role="alert">{{ error() }}</p>
      } @else if (page(); as p) {
        @if (p.summary.count === 0) {
          <p class="mt-5 rounded-3xl border border-dashed border-line p-6 text-ink-soft">
            Todavía no hay reseñas. Las escriben quienes ya visitaron el restaurante con una reserva de Quindío Food Booking.
          </p>
        } @else {
          <div class="mt-6 grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)]">
            <div class="h-fit rounded-3xl bg-forest-900 p-6 text-cream md:sticky md:top-24">
              <p class="font-display text-6xl leading-none">{{ decimal(p.summary.average) }}</p>
              <qfb-stars class="mt-3" [value]="p.summary.average" [size]="20" />
              <p class="mt-2 text-sm text-cream/75">{{ p.summary.count }} {{ p.summary.count === 1 ? 'reseña' : 'reseñas' }}</p>
              <dl class="mt-6 space-y-2">
                @for (row of bars(); track row.stars) {
                  <div class="grid grid-cols-[1.5rem_1fr_2rem] items-center gap-2 text-xs">
                    <dt class="flex items-center gap-0.5 font-semibold tabular-nums">{{ row.stars }}<qfb-icon name="star" [size]="10" class="text-gold-300" /></dt>
                    <dd class="h-2 overflow-hidden rounded-full bg-cream/15" [attr.aria-label]="row.count + ' reseñas de ' + row.stars + ' estrellas'">
                      <span class="block h-full rounded-full bg-gold-300 transition-transform duration-700 ease-(--ease-out-expo) origin-left" [style.transform]="'scaleX(' + row.share + ')'"></span>
                    </dd>
                    <dd class="text-right text-cream/75">{{ row.count }}</dd>
                  </div>
                }
              </dl>
            </div>

            <div>
              <ul class="space-y-4">
                @for (r of reviews(); track r.id) {
                  <li class="rounded-3xl border border-line bg-cream p-5">
                    <div class="flex items-start gap-3">
                      <span class="grid size-10 shrink-0 place-items-center rounded-full bg-terracotta-100 font-display text-lg text-terracotta-700" aria-hidden="true">{{ r.authorName.charAt(0) }}</span>
                      <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <p class="font-semibold text-forest-900">{{ r.authorName }}</p>
                          <qfb-stars [value]="r.rating" [size]="14" />
                        </div>
                        <p class="text-xs text-ink-soft">Visitó en {{ month(r.visitedOn) }}</p>
                      </div>
                    </div>
                    <p class="mt-3 leading-relaxed whitespace-pre-line text-ink">{{ r.comment }}</p>
                    @if (r.reply) {
                      <div class="mt-4 rounded-2xl border border-forest-100 bg-forest-50 px-4 py-3">
                        <p class="text-sm font-semibold text-forest-700">Respuesta del restaurante</p>
                        <p class="mt-1 text-sm leading-relaxed whitespace-pre-line text-forest-900">{{ r.reply }}</p>
                      </div>
                    }
                  </li>
                }
              </ul>
              @if (hasMore()) {
                <button type="button" class="btn-ghost mt-5" [disabled]="loading()" (click)="more()">
                  {{ loading() ? 'Cargando…' : 'Ver más reseñas' }}
                </button>
              }
            </div>
          </div>
        }
      }
    </section>
  `,
})
export class RestaurantReviews {
  readonly slug = input.required<string>();

  private readonly api = inject(ReviewsApi);
  protected readonly page = signal<ReviewsPage | null>(null);
  protected readonly reviews = signal<ReviewView[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly month = formatMonthYear;
  protected readonly decimal = (n: number) => n.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  protected readonly bars = computed(() => {
    const p = this.page();
    if (!p) return [];
    const max = Math.max(1, ...p.distribution);
    return p.distribution.map((count, i) => ({ stars: 5 - i, count, share: count / max }));
  });
  protected readonly hasMore = computed(() => {
    const p = this.page();
    return !!p && this.reviews().length < p.total;
  });

  constructor() {
    effect(() => {
      const slug = this.slug();
      this.reviews.set([]);
      void this.load(slug, 1);
    });
  }

  protected more(): void {
    const p = this.page();
    if (p) void this.load(this.slug(), p.page + 1);
  }

  private async load(slug: string, page: number): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.forRestaurant(slug, page);
      this.page.set(result);
      this.reviews.update((list) => (page === 1 ? result.items : [...list, ...result.items]));
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }
}
