import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import type { OwnerReservationView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReservationsApi } from '../../core/api/reservations.api';
import { ToastService } from '../../core/ui/toast.service';
import { formatTime, localDate } from '../../shared/format';
import { Spinner } from '../../shared/ui/spinner';
import { StatusBadge } from '../../shared/ui/status-badge';

const timeOf = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }).format(new Date(iso));

/** Agenda del día para el restaurante: quién llega, a qué hora y en qué mesa. */
@Component({
  selector: 'qfb-day-reservations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner, StatusBadge],
  template: `
    <div class="flex flex-wrap items-end gap-4">
      <div>
        <label class="field-label" for="agenda-dia">Día</label>
        <input id="agenda-dia" type="date" class="field-input" [value]="date()" (change)="date.set($any($event.target).value)" />
      </div>
      <p class="pb-3 text-sm text-ink-soft">{{ confirmedCount() }} confirmadas</p>
    </div>
    <div class="mt-6" aria-live="polite">
      @if (loading()) {
        <qfb-spinner />
      } @else if (reservations().length === 0) {
        <p class="rounded-2xl bg-paper-deep p-6 text-sm text-ink-soft">No hay reservas para este día.</p>
      } @else {
        <div class="overflow-x-auto rounded-2xl border border-line">
          <table class="w-full bg-cream text-left text-sm">
            <thead class="bg-paper-deep text-xs tracking-wider text-ink-soft uppercase">
              <tr><th class="px-4 py-3">Hora</th><th class="px-4 py-3">Cliente</th><th class="px-4 py-3">Mesa</th><th class="px-4 py-3">Personas</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3"><span class="sr-only">Acciones</span></th></tr>
            </thead>
            <tbody class="divide-y divide-line">
              @for (r of reservations(); track r.id) {
                <tr>
                  <td class="px-4 py-3 font-display text-lg text-forest-900">{{ time(start(r.startsAt)) }}</td>
                  <td class="px-4 py-3"><span class="font-semibold">{{ r.customerName }}</span><br /><a class="text-xs text-ink-soft hover:underline" [href]="'tel:+57' + r.customerPhone">{{ r.customerPhone }}</a>
                    @if (r.notes) { <p class="mt-1 text-xs text-terracotta-700">“{{ r.notes }}”</p> }</td>
                  <td class="px-4 py-3">{{ r.tableLabel }}</td>
                  <td class="px-4 py-3">{{ r.partySize }}</td>
                  <td class="px-4 py-3"><qfb-status-badge [status]="r.status" /></td>
                  <td class="px-4 py-3 text-right whitespace-nowrap">
                    @if (r.status === 'CONFIRMED') {
                      <button type="button" class="mr-2 text-xs font-bold text-forest-700 hover:underline" (click)="close(r, 'COMPLETED')">Llegó</button>
                      <button type="button" class="text-xs font-bold text-danger hover:underline" (click)="close(r, 'NO_SHOW')">No vino</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class DayReservations {
  private readonly api = inject(ReservationsApi);
  private readonly toasts = inject(ToastService);

  readonly restaurantId = input.required<string>();
  protected readonly date = signal(localDate(0));
  protected readonly reservations = signal<OwnerReservationView[]>([]);
  protected readonly loading = signal(false);
  protected readonly confirmedCount = () => this.reservations().filter((r) => r.status === 'CONFIRMED').length;
  protected readonly time = formatTime;
  protected readonly start = timeOf;

  constructor() {
    effect(() => void this.load(this.restaurantId(), this.date()));
  }

  private async load(restaurantId: string, date: string): Promise<void> {
    this.loading.set(true);
    try {
      this.reservations.set(await this.api.restaurantDay(restaurantId, date));
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  protected async close(reservation: OwnerReservationView, outcome: 'COMPLETED' | 'NO_SHOW'): Promise<void> {
    try {
      const updated = await this.api.close(reservation.id, outcome);
      this.reservations.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    }
  }
}
