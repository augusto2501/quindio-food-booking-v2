import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ExperienceBookingView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ExperiencesApi } from '../../core/api/experiences.api';
import { ToastService } from '../../core/ui/toast.service';
import { formatCop, formatDateTime } from '../../shared/format';

/** Inscripciones del cliente a experiencias: próximas (cancelables) y anteriores. */
@Component({
  selector: 'qfb-my-experiences',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <h2 class="mt-14 text-2xl">Experiencias</h2>
    @if (upcoming().length) {
      <ol class="mt-5 space-y-4">
        @for (b of upcoming(); track b.id) {
          <li class="card grid gap-5 p-6 sm:grid-cols-[auto_1fr_auto] sm:items-center">
            <div class="rounded-2xl bg-terracotta-600 px-4 py-3 text-center text-cream">
              <span class="block text-[0.65rem] font-bold tracking-[0.2em] text-terracotta-100 uppercase">Código</span>
              <span class="font-display text-lg">{{ b.code }}</span>
            </div>
            <div>
              <a [routerLink]="['/experiencias', b.experience.id]" class="font-display text-2xl text-forest-900 hover:text-terracotta-700">{{ b.experience.title }}</a>
              <p class="mt-1 text-sm text-ink-soft first-letter:uppercase">{{ when(b.experience.startsAt) }}</p>
              <p class="text-sm text-ink-soft">{{ b.experience.host.name }} · {{ b.seats }} {{ b.seats === 1 ? 'cupo' : 'cupos' }} · {{ b.totalCop === 0 ? 'sin costo' : cop(b.totalCop) + ' en el lugar' }}</p>
            </div>
            <div class="flex flex-col items-start gap-2 sm:items-end">
              @if (confirming() === b.id) {
                <button type="button" class="btn-danger !px-4 !py-2" [disabled]="busy()" (click)="cancel(b)">Sí, cancelar</button>
                <button type="button" class="text-xs font-semibold text-ink-soft hover:text-forest-900" (click)="confirming.set(null)">Volver</button>
              } @else if (b.canCancel) {
                <button type="button" class="btn-ghost !px-4 !py-2" (click)="confirming.set(b.id)">Cancelar cupo</button>
              } @else {
                <span class="text-xs text-ink-soft">Faltan menos de 24 h: llama al restaurante</span>
              }
            </div>
          </li>
        }
      </ol>
    } @else if (!loading()) {
      <div class="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-line p-6">
        <p class="text-ink-soft">No tienes experiencias próximas.</p>
        <a routerLink="/experiencias" class="btn-ghost">Ver catas, cenas y clases</a>
      </div>
    }
    @if (past().length) {
      <ul class="mt-4 divide-y divide-line rounded-3xl border border-line bg-cream">
        @for (b of past(); track b.id) {
          <li class="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-sm">
            <span><strong class="text-forest-900">{{ b.experience.title }}</strong> <span class="text-ink-soft">· {{ when(b.experience.startsAt) }}</span></span>
            <span class="rounded-full px-3 py-1 text-xs font-bold" [class]="b.status === 'CANCELLED' ? 'bg-terracotta-50 text-terracotta-700' : 'bg-paper-deep text-ink-soft'">
              {{ b.status === 'CANCELLED' ? 'Cancelada' : 'Realizada' }}
            </span>
          </li>
        }
      </ul>
    }
  `,
})
export class MyExperiences {
  private readonly api = inject(ExperiencesApi);
  private readonly toasts = inject(ToastService);

  protected readonly bookings = signal<ExperienceBookingView[]>([]);
  protected readonly loading = signal(true);
  protected readonly confirming = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly when = formatDateTime;
  protected readonly cop = formatCop;

  protected readonly upcoming = computed(() =>
    this.bookings()
      .filter((b) => b.status === 'CONFIRMED' && new Date(b.experience.endsAt) > new Date())
      .sort((a, b) => a.experience.startsAt.localeCompare(b.experience.startsAt)),
  );
  protected readonly past = computed(() => {
    const upcoming = new Set(this.upcoming().map((b) => b.id));
    return this.bookings().filter((b) => !upcoming.has(b.id));
  });

  constructor() {
    this.api
      .mine()
      .then((list) => this.bookings.set(list))
      .catch((e: unknown) => this.toasts.error(toApiError(e).message))
      .finally(() => this.loading.set(false));
  }

  protected async cancel(booking: ExperienceBookingView): Promise<void> {
    this.busy.set(true);
    try {
      const updated = await this.api.cancelBooking(booking.id);
      this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
      this.toasts.success('Cupo cancelado. Quedó libre para otra persona.');
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    } finally {
      this.busy.set(false);
      this.confirming.set(null);
    }
  }
}
