import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CUISINES, MUNICIPALITIES, type Cuisine, type Municipality, type Page, type RestaurantSummary } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { RestaurantsApi } from '../../core/api/restaurants.api';
import { RestaurantCard } from '../../shared/ui/restaurant-card';
import { Spinner } from '../../shared/ui/spinner';
import { optionsOf, Select, type SelectOption } from '../../shared/ui/select';
import { Icon } from '../../shared/ui/icon';

const PAGE_SIZE = 12;
const SEARCH_DEBOUNCE_MS = 350;

const oneOf = <T extends string>(options: readonly T[], value: string | undefined): T | undefined =>
  options.find((o) => o === value);

/** Los filtros viven en la URL: se pueden compartir y sobreviven a recargar la página. */
@Component({
  selector: 'qfb-restaurant-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RestaurantCard, Spinner, Select, Icon],
  template: `
    <section class="mx-auto max-w-7xl px-5 pt-14 lg:px-8">
      <h1 class="text-5xl">
        Restaurantes
        @if (selectedMunicipality()) { <span class="text-ink-soft">en {{ selectedMunicipality() }}</span> }
      </h1>

      <form class="mt-10 grid gap-4 rounded-3xl border border-line bg-cream p-4 shadow-(--shadow-lift) md:grid-cols-[2fr_1fr_1fr_1fr]" role="search" (submit)="$event.preventDefault()">
        <div>
          <label class="field-label" for="q">Nombre</label>
          <input id="q" class="field-input" type="search" maxlength="60" placeholder="Ej. Fonda, café…" [value]="q() ?? ''" (input)="onQuery($any($event.target).value)" />
        </div>
        <div>
          <label class="field-label" for="municipio">Municipio</label>
          <qfb-select inputId="municipio" placeholder="Todo el Quindío" [options]="municipalityOptions" [value]="selectedMunicipality() ?? ''" (valueChange)="navigate({ municipio: $event || null })" />
        </div>
        <div>
          <label class="field-label" for="cocina">Cocina</label>
          <qfb-select inputId="cocina" placeholder="Todas las cocinas" [options]="cuisineOptions" [value]="selectedCuisine() ?? ''" (valueChange)="navigate({ cocina: $event || null })" />
        </div>
        <div>
          <label class="field-label" for="orden">Ordenar</label>
          <qfb-select inputId="orden" [options]="sortOptions" [value]="byRating() ? 'calificacion' : 'nombre'" (valueChange)="navigate({ orden: $event === 'calificacion' ? 'calificacion' : null })" />
        </div>
      </form>

      <div class="mt-10" aria-live="polite">
        @if (loading()) {
          <qfb-spinner label="Buscando mesas…" />
        } @else if (error()) {
          <p class="rounded-2xl bg-terracotta-50 p-6 text-terracotta-700" role="alert">{{ error() }}</p>
        } @else if (result(); as page) {
          <p class="text-sm text-ink-soft">{{ page.total }} {{ page.total === 1 ? 'restaurante' : 'restaurantes' }}</p>
          @if (page.items.length) {
            <div class="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              @for (r of page.items; track r.id) { <qfb-restaurant-card [restaurant]="r" /> }
            </div>
          } @else {
            <div class="mt-6 rounded-3xl border border-dashed border-line p-12 text-center">
              <p class="font-display text-2xl text-forest-900">No encontramos restaurantes con esos filtros.</p>
              <button type="button" class="btn-ghost mt-6" (click)="navigate({ municipio: null, cocina: null, q: null })">Quitar filtros</button>
            </div>
          }
          @if (totalPages() > 1) {
            <nav class="mt-12 flex items-center justify-center gap-3" aria-label="Paginación">
              <button type="button" class="btn-ghost" [disabled]="currentPage() <= 1" (click)="navigate({ pagina: currentPage() - 1 })"><qfb-icon name="arrow-left" /> Anterior</button>
              <span class="text-sm text-ink-soft">Página {{ currentPage() }} de {{ totalPages() }}</span>
              <button type="button" class="btn-ghost" [disabled]="currentPage() >= totalPages()" (click)="navigate({ pagina: currentPage() + 1 })">Siguiente <qfb-icon name="arrow-right" /></button>
            </nav>
          }
        }
      </div>
    </section>
  `,
})
export class RestaurantListPage {
  private readonly api = inject(RestaurantsApi);
  private readonly router = inject(Router);

  // Parámetros de la URL (withComponentInputBinding).
  readonly municipio = input<string>();
  readonly cocina = input<string>();
  readonly q = input<string>();
  readonly pagina = input<string>();
  readonly orden = input<string>();

  protected readonly municipalities = MUNICIPALITIES;
  protected readonly cuisines = CUISINES;
  protected readonly municipalityOptions = optionsOf(MUNICIPALITIES);
  protected readonly cuisineOptions = optionsOf(CUISINES);
  protected readonly sortOptions: SelectOption[] = [
    { value: 'nombre', label: 'Por nombre', hint: 'De la A a la Z' },
    { value: 'calificacion', label: 'Mejor calificados', hint: 'Según reseñas verificadas' },
  ];
  protected readonly selectedMunicipality = computed<Municipality | undefined>(() => oneOf(MUNICIPALITIES, this.municipio()));
  protected readonly selectedCuisine = computed<Cuisine | undefined>(() => oneOf(CUISINES, this.cocina()));
  protected readonly byRating = computed(() => this.orden() === 'calificacion');
  protected readonly currentPage = computed(() => Math.max(1, Number.parseInt(this.pagina() ?? '1', 10) || 1));

  protected readonly result = signal<Page<RestaurantSummary> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly totalPages = computed(() => {
    const page = this.result();
    return page ? Math.ceil(page.total / page.pageSize) : 0;
  });

  private debounce: ReturnType<typeof setTimeout> | undefined;
  private requestId = 0;

  constructor() {
    effect(() => {
      const query = {
        municipality: this.selectedMunicipality(),
        cuisine: this.selectedCuisine(),
        q: this.q()?.trim() || undefined,
        page: this.currentPage(),
        pageSize: PAGE_SIZE,
        sort: this.byRating() ? ('rating' as const) : ('name' as const),
      };
      void this.load(query);
    });
  }

  private async load(query: Parameters<RestaurantsApi['search']>[0]): Promise<void> {
    const id = ++this.requestId; // descarta respuestas viejas si el usuario sigue filtrando
    this.loading.set(true);
    this.error.set(null);
    try {
      const page = await this.api.search(query);
      if (id === this.requestId) this.result.set(page);
    } catch (e) {
      if (id === this.requestId) this.error.set(toApiError(e).message);
    } finally {
      if (id === this.requestId) this.loading.set(false);
    }
  }

  protected onQuery(value: string): void {
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.navigate({ q: value.trim() || null }), SEARCH_DEBOUNCE_MS);
  }

  protected navigate(params: Record<string, string | number | null>): void {
    const resetPage = !('pagina' in params);
    void this.router.navigate([], {
      queryParams: resetPage ? { ...params, pagina: null } : params,
      queryParamsHandling: 'merge',
    });
  }
}
