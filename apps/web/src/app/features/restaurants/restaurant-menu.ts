import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { MENU_CATEGORIES, type MenuCategory, type MenuItemView } from '@qfb/contracts';
import { RestaurantsApi } from '../../core/api/restaurants.api';
import { formatCop } from '../../shared/format';
import { PHOTOS } from '../../shared/photos';

/** Carta pública: pestañas por categoría y platos con foto, descripción y precio. */
@Component({
  selector: 'qfb-restaurant-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (groups().length) {
      <section aria-labelledby="titulo-carta">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="titulo-carta" class="text-3xl">La carta</h2>
            <p class="mt-2 text-sm text-ink-soft">Precios en pesos colombianos</p>
          </div>
          <div class="flex flex-wrap gap-2" role="tablist" aria-label="Secciones de la carta">
            @for (g of groups(); track g.category) {
              <button type="button" role="tab" [id]="'carta-tab-' + $index" [attr.aria-selected]="active() === g.category" aria-controls="carta-panel"
                class="rounded-full border px-4 py-2 text-sm font-semibold transition"
                [class]="active() === g.category ? 'border-forest-900 bg-forest-900 text-cream' : 'border-line bg-cream text-forest-900 hover:border-forest-500'"
                (click)="selected.set(g.category)">
                {{ g.category }} <span class="opacity-60">{{ g.items.length }}</span>
              </button>
            }
          </div>
        </div>

        <ul id="carta-panel" role="tabpanel" class="mt-6 grid gap-x-10 gap-y-2 md:grid-cols-2">
          @for (item of current(); track item.id) {
            <li class="flex gap-4 rounded-3xl p-3 transition hover:bg-cream" [class.opacity-55]="!item.available">
              @if (item.photo) {
                <img class="size-24 shrink-0 rounded-2xl object-cover shadow-(--shadow-lift)" [src]="'/fotos/' + item.photo + '-720.webp'"
                  [alt]="photoInfo[item.photo].alt" width="96" height="96" loading="lazy" decoding="async" />
              }
              <div class="min-w-0 flex-1 pt-1">
                <div class="flex items-baseline gap-2">
                  <h3 class="font-display text-xl leading-tight text-forest-900">{{ item.name }}</h3>
                  <span class="mb-1 flex-1 border-b border-dotted border-ink-soft/40" aria-hidden="true"></span>
                  <span class="font-semibold whitespace-nowrap text-terracotta-700">{{ cop(item.priceCop) }}</span>
                </div>
                @if (item.description) { <p class="mt-1 text-sm leading-relaxed text-ink-soft">{{ item.description }}</p> }
                @if (!item.available) { <p class="mt-1 text-xs font-bold tracking-widest text-terracotta-700 uppercase">Agotado hoy</p> }
              </div>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class RestaurantMenu {
  readonly slug = input.required<string>();

  private readonly api = inject(RestaurantsApi);
  protected readonly cop = formatCop;
  protected readonly photoInfo = PHOTOS;
  protected readonly items = signal<MenuItemView[]>([]);
  protected readonly selected = signal<MenuCategory | null>(null);

  protected readonly groups = computed(() =>
    MENU_CATEGORIES.map((category) => ({ category, items: this.items().filter((i) => i.category === category) })).filter(
      (g) => g.items.length > 0,
    ),
  );
  /** Abre en platos fuertes si los hay; si no, en la primera sección con platos. */
  protected readonly active = computed(() => {
    const available = this.groups().map((g) => g.category);
    const chosen = this.selected();
    if (chosen && available.includes(chosen)) return chosen;
    return available.includes('Platos fuertes') ? 'Platos fuertes' : (available[0] ?? null);
  });
  protected readonly current = computed(() => this.groups().find((g) => g.category === this.active())?.items ?? []);

  constructor() {
    effect(() => {
      this.api
        .menu(this.slug())
        .then((list) => this.items.set(list))
        .catch(() => this.items.set([]));
    });
  }
}
