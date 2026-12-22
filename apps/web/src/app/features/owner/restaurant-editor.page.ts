import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { OpeningPeriod, OwnerRestaurant, RestaurantProfileInput } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { OwnerApi } from '../../core/api/restaurants.api';
import { ToastService } from '../../core/ui/toast.service';
import { Spinner } from '../../shared/ui/spinner';
import { DayReservations } from './day-reservations';
import { OpeningHoursEditor } from './opening-hours-editor';
import { ProfileForm } from './profile-form';
import { MenuEditor } from './menu-editor';
import { TablesEditor, type TableChange } from './tables-editor';
import { ExperiencesManager } from './experiences-manager';
import { ReviewsInbox } from './reviews-inbox';
import { StatsDashboard } from './stats-dashboard';
import { Icon } from '../../shared/ui/icon';

type Tab = 'agenda' | 'estadisticas' | 'resenas' | 'experiencias' | 'perfil' | 'carta' | 'horario' | 'mesas';

const TABS: { id: Tab; label: string }[] = [
  { id: 'agenda', label: 'Reservas' },
  { id: 'estadisticas', label: 'Estadísticas' },
  { id: 'resenas', label: 'Reseñas' },
  { id: 'experiencias', label: 'Experiencias' },
  { id: 'perfil', label: 'Perfil' },
  { id: 'carta', label: 'Carta' },
  { id: 'horario', label: 'Horario' },
  { id: 'mesas', label: 'Mesas' },
];

@Component({
  selector: 'qfb-restaurant-editor-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Spinner, ProfileForm, MenuEditor, OpeningHoursEditor, TablesEditor, DayReservations, StatsDashboard, ReviewsInbox, ExperiencesManager, Icon],
  template: `
    @if (restaurant(); as r) {
      <section class="mx-auto max-w-6xl px-5 py-14 lg:px-8">
        <a routerLink="/panel" class="inline-flex items-center gap-1.5 transition-[gap] duration-200 hover:gap-2.5 text-sm font-semibold text-ink-soft hover:text-ink"><qfb-icon name="arrow-left" /> Mis restaurantes</a>
        <div class="mt-4 flex flex-wrap items-start justify-between gap-6">
          <div>
            <h1 class="text-5xl">{{ r.name }}</h1>
            <p class="mt-2 text-sm text-ink-soft">{{ r.cuisine }} en {{ r.municipality }}</p>
          </div>
          <div class="flex flex-col items-end gap-2">
            @if (r.status === 'PUBLISHED') {
              <a [routerLink]="['/restaurantes', r.slug]" class="text-sm font-semibold text-terracotta-700 underline">Ver página pública</a>
              <button type="button" class="btn-ghost" [disabled]="busy()" (click)="publish(false)">Despublicar</button>
            } @else {
              <button type="button" class="btn-primary" [disabled]="busy() || missing().length > 0" (click)="publish(true)">Publicar</button>
              @if (missing().length) { <p class="text-xs text-ink-soft">Falta: {{ missing().join(', ') }}</p> }
            }
          </div>
        </div>

        <div class="mt-10 flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Secciones del restaurante">
          @for (t of tabs; track t.id) {
            <button type="button" role="tab" [id]="'tab-' + t.id" [attr.aria-selected]="tab() === t.id" [attr.aria-controls]="'panel-' + t.id"
              class="-mb-px border-b-2 px-5 py-3 text-sm font-bold transition"
              [class]="tab() === t.id ? 'border-terracotta-600 text-forest-900' : 'border-transparent text-ink-soft hover:text-forest-900'"
              (click)="tab.set(t.id)">{{ t.label }}</button>
          }
        </div>

        <div class="mt-8" role="tabpanel" [id]="'panel-' + tab()" [attr.aria-labelledby]="'tab-' + tab()">
          @switch (tab()) {
            @case ('agenda') { <qfb-day-reservations [restaurantId]="r.id" /> }
            @case ('estadisticas') { <qfb-stats-dashboard [restaurantId]="r.id" /> }
            @case ('resenas') { <qfb-reviews-inbox [restaurantId]="r.id" /> }
            @case ('experiencias') { <qfb-experiences-manager [restaurantId]="r.id" /> }
            @case ('perfil') { <qfb-profile-form [initial]="r" [busy]="busy()" (save)="saveProfile($event)" /> }
            @case ('carta') { <qfb-menu-editor [restaurantId]="r.id" /> }
            @case ('horario') { <qfb-opening-hours-editor [initial]="r.openingHours" [busy]="busy()" (save)="saveHours($event)" /> }
            @case ('mesas') { <qfb-tables-editor [tables]="r.tables" [busy]="busy()" (change)="saveTable($event)" /> }
          }
        </div>
      </section>
    } @else if (notFound()) {
      <section class="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 class="text-4xl">Restaurante no encontrado</h1>
        <a routerLink="/panel" class="btn-forest mt-8">Volver al panel</a>
      </section>
    } @else {
      <div class="grid min-h-[50vh] place-items-center"><qfb-spinner /></div>
    }
  `,
})
export class RestaurantEditorPage {
  private readonly api = inject(OwnerApi);
  private readonly toasts = inject(ToastService);

  readonly id = input.required<string>();
  protected readonly tabs = TABS;
  protected readonly tab = signal<Tab>('agenda');
  protected readonly restaurant = signal<OwnerRestaurant | null>(null);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);

  /** Lo mismo que exige el dominio para publicar, para explicarlo antes de intentar. */
  protected readonly missing = computed(() => {
    const r = this.restaurant();
    if (!r) return [];
    return [
      ...(r.openingHours.length ? [] : ['horario']),
      ...(r.tables.some((t) => t.active) ? [] : ['una mesa activa']),
    ];
  });

  constructor() {
    effect(() => {
      this.api
        .get(this.id())
        .then((r) => this.restaurant.set(r))
        .catch(() => this.notFound.set(true));
    });
  }

  private async run(action: () => Promise<OwnerRestaurant>, success: string): Promise<void> {
    this.busy.set(true);
    try {
      this.restaurant.set(await action());
      this.toasts.success(success);
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected saveProfile(profile: RestaurantProfileInput): Promise<void> {
    return this.run(() => this.api.updateProfile(this.id(), profile), 'Perfil actualizado');
  }
  protected saveHours(periods: OpeningPeriod[]): Promise<void> {
    return this.run(() => this.api.setOpeningHours(this.id(), periods), 'Horario guardado');
  }
  protected saveTable({ tableId, table }: TableChange): Promise<void> {
    return tableId
      ? this.run(() => this.api.updateTable(this.id(), tableId, table), 'Mesa actualizada')
      : this.run(() => this.api.addTable(this.id(), table), 'Mesa agregada');
  }
  protected publish(value: boolean): Promise<void> {
    return this.run(() => this.api.publish(this.id(), value), value ? '¡Publicado! Ya recibe reservas.' : 'Restaurante despublicado');
  }
}
