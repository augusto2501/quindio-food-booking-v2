import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { OwnerRestaurant, RestaurantProfileInput } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { OwnerApi } from '../../core/api/restaurants.api';
import { ToastService } from '../../core/ui/toast.service';
import { Spinner } from '../../shared/ui/spinner';
import { ProfileForm } from './profile-form';

@Component({
  selector: 'qfb-owner-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Spinner, ProfileForm],
  template: `
    <section class="mx-auto max-w-6xl px-5 py-14 lg:px-8">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p class="eyebrow">Panel del restaurante</p>
          <h1 class="mt-3 text-5xl">Mis restaurantes</h1>
        </div>
        @if (!creating()) { <button type="button" class="btn-primary" (click)="creating.set(true)">+ Nuevo restaurante</button> }
      </div>

      @if (creating()) {
        <div class="card mt-10 p-8">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-2xl">Nuevo restaurante</h2>
            <button type="button" class="text-sm font-semibold text-ink-soft hover:text-ink" (click)="creating.set(false)">Cancelar</button>
          </div>
          <qfb-profile-form submitLabel="Crear borrador" [busy]="busy()" (save)="create($event)" />
        </div>
      }

      @if (loading()) {
        <div class="mt-10"><qfb-spinner /></div>
      } @else if (restaurants().length) {
        <ul class="mt-10 grid gap-5 md:grid-cols-2">
          @for (r of restaurants(); track r.id) {
            <li>
              <a [routerLink]="['/panel', r.id]" class="card group flex items-start justify-between gap-4 p-6 transition hover:-translate-y-0.5 hover:shadow-(--shadow-float)">
                <div>
                  <p class="eyebrow">{{ r.cuisine }} · {{ r.municipality }}</p>
                  <p class="mt-2 font-display text-2xl text-forest-900 group-hover:text-terracotta-700">{{ r.name }}</p>
                  <p class="mt-2 text-sm text-ink-soft">{{ activeTables(r) }} mesas activas · {{ r.openingHours.length }} días de atención</p>
                </div>
                <span class="rounded-full px-3 py-1 text-xs font-bold" [class]="r.status === 'PUBLISHED' ? 'bg-forest-50 text-forest-700' : 'bg-gold-300/40 text-warning'">
                  {{ r.status === 'PUBLISHED' ? 'Publicado' : 'Borrador' }}
                </span>
              </a>
            </li>
          }
        </ul>
      } @else if (!creating()) {
        <div class="mt-10 rounded-3xl border border-dashed border-line p-12 text-center">
          <p class="font-display text-2xl text-forest-900">Aún no tienes restaurantes.</p>
          <p class="mt-2 text-ink-soft">Crea el perfil, define horario y mesas, y publícalo.</p>
        </div>
      }
    </section>
  `,
})
export class OwnerDashboardPage {
  private readonly api = inject(OwnerApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly profileForm = viewChild(ProfileForm);

  protected readonly restaurants = signal<OwnerRestaurant[]>([]);
  protected readonly loading = signal(true);
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);

  constructor() {
    this.api
      .list()
      .then((list) => this.restaurants.set(list))
      .catch((e: unknown) => this.toasts.error(toApiError(e).message))
      .finally(() => this.loading.set(false));
  }

  protected activeTables(r: OwnerRestaurant): number {
    return r.tables.filter((t) => t.active).length;
  }

  protected async create(profile: RestaurantProfileInput): Promise<void> {
    this.busy.set(true);
    try {
      const created = await this.api.create(profile);
      this.toasts.success('Borrador creado. Ahora define horario y mesas.');
      await this.router.navigate(['/panel', created.id]);
    } catch (e) {
      const error = toApiError(e);
      this.profileForm()?.setServerErrors(error.fieldErrors);
      this.toasts.error(error.message);
    } finally {
      this.busy.set(false);
    }
  }
}
