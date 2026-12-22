import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BOOKING_RULES, type AvailabilitySlot, type ReservationView, type RestaurantDetail } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReservationsApi } from '../../core/api/reservations.api';
import { RestaurantsApi } from '../../core/api/restaurants.api';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { formatDateTime, formatDay, formatTime, localDate } from '../../shared/format';
import { Spinner } from '../../shared/ui/spinner';
import { Icon } from '../../shared/ui/icon';

const DAYS_SHOWN = 14;

@Component({
  selector: 'qfb-booking-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Spinner, Icon],
  template: `
    <aside class="card sticky top-24 overflow-hidden" aria-labelledby="titulo-reserva">
      @if (confirmed(); as r) {
        <div class="bg-forest-900 p-7 text-cream">
          <p class="text-sm font-semibold text-gold-300">Reserva confirmada</p>
          <p class="mt-3 font-display text-4xl text-cream">{{ r.code }}</p>
          <p class="mt-3 text-sm text-cream/80">{{ when(r.startsAt) }} · {{ r.partySize }} {{ r.partySize === 1 ? 'persona' : 'personas' }} · {{ r.tableLabel }}</p>
        </div>
        <div class="space-y-3 p-7 text-sm text-ink-soft">
          <p>Te enviamos la confirmación por correo. Puedes cancelar hasta 2 horas antes.</p>
          <a routerLink="/mis-reservas" class="btn-forest w-full">Ver mis reservas</a>
          <button type="button" class="btn-ghost w-full" (click)="confirmed.set(null)">Hacer otra reserva</button>
        </div>
      } @else {
        <div class="border-b border-line p-7">
          <h2 id="titulo-reserva" class="text-2xl">Reserva tu mesa</h2>
          <p class="mt-1 text-sm text-ink-soft">Turnos de {{ restaurant().reservationMinutes }} minutos · grupos de hasta {{ restaurant().maxPartySize }}</p>
        </div>
        <div class="space-y-6 p-7">
          <div>
            <span class="field-label" id="lbl-personas">Personas</span>
            <div class="flex items-center gap-3" role="group" aria-labelledby="lbl-personas">
              <button type="button" class="grid size-11 place-items-center rounded-full border border-line text-xl hover:border-forest-500 disabled:opacity-40" aria-label="Una persona menos" [disabled]="partySize() <= 1" (click)="setParty(partySize() - 1)"><qfb-icon name="minus" /></button>
              <output class="w-10 text-center font-display text-3xl text-forest-900" aria-live="polite">{{ partySize() }}</output>
              <button type="button" class="grid size-11 place-items-center rounded-full border border-line text-xl hover:border-forest-500 disabled:opacity-40" aria-label="Una persona más" [disabled]="partySize() >= restaurant().maxPartySize" (click)="setParty(partySize() + 1)"><qfb-icon name="plus" /></button>
            </div>
          </div>

          <div>
            <span class="field-label" id="lbl-dia">Día</span>
            <div class="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2" role="radiogroup" aria-labelledby="lbl-dia">
              @for (d of days; track d) {
                <button type="button" role="radio" [attr.aria-checked]="d === date()"
                  class="min-w-[4.6rem] shrink-0 snap-start rounded-2xl border px-3 py-2.5 text-center text-xs font-semibold transition first-letter:uppercase"
                  [class]="d === date() ? 'border-forest-900 bg-forest-900 text-cream' : 'border-line bg-cream text-ink-soft hover:border-forest-500'"
                  (click)="selectDate(d)">{{ dayLabel(d) }}</button>
              }
            </div>
          </div>

          <div>
            <span class="field-label" id="lbl-hora">Hora</span>
            <div aria-live="polite">
              @if (loading()) {
                <qfb-spinner label="Buscando mesas libres…" />
              } @else if (error()) {
                <p class="text-sm text-danger" role="alert">{{ error() }}</p>
              } @else if (slots().length === 0) {
                <p class="rounded-2xl bg-paper-deep p-4 text-sm text-ink-soft">No hay mesas libres ese día para {{ partySize() }}. Prueba otro día.</p>
              } @else {
                <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="lbl-hora">
                  @for (s of slots(); track s.startsAt) {
                    <button type="button" role="radio" [attr.aria-checked]="s.startsAt === selected()?.startsAt"
                      class="rounded-xl border py-2.5 text-sm font-semibold transition"
                      [class]="s.startsAt === selected()?.startsAt ? 'border-terracotta-600 bg-terracotta-600 text-cream' : 'border-line bg-cream text-forest-900 hover:border-terracotta-500'"
                      (click)="selected.set(s)">{{ time(s.time) }}</button>
                  }
                </div>
              }
            </div>
          </div>

          <div>
            <label class="field-label" for="notas">Notas para el restaurante <span class="font-normal normal-case">(opcional)</span></label>
            <textarea id="notas" class="field-input" rows="2" maxlength="300" placeholder="Cumpleaños, silla para bebé, alergias…" (input)="notes.set($any($event.target).value)"></textarea>
          </div>

          @if (canBook()) {
            <button type="button" class="btn-primary w-full" [disabled]="!selected() || booking()" (click)="book()">
              {{ booking() ? 'Confirmando…' : selected() ? 'Confirmar a las ' + time(selected()!.time) : 'Elige una hora' }}
            </button>
          } @else if (auth.isAuthenticated()) {
            <p class="rounded-2xl bg-paper-deep p-4 text-sm text-ink-soft">Las reservas se hacen con una cuenta de cliente.</p>
          } @else {
            <a class="btn-primary w-full" routerLink="/ingresar" [queryParams]="{ volver: returnUrl() }">Ingresa para reservar</a>
          }
          <p class="text-center text-xs text-ink-soft">Sin costo · Cancelación gratuita hasta {{ cancelHours }} horas antes</p>
        </div>
      }
    </aside>
  `,
})
export class BookingPanel {
  private readonly restaurantsApi = inject(RestaurantsApi);
  private readonly reservationsApi = inject(ReservationsApi);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthStore);

  readonly restaurant = input.required<RestaurantDetail>();

  protected readonly days = Array.from({ length: DAYS_SHOWN }, (_, i) => localDate(i));
  protected readonly cancelHours = BOOKING_RULES.customerCancelUntilMinutes / 60;
  protected readonly date = signal(localDate(0));
  protected readonly partySize = signal(2);
  protected readonly slots = signal<AvailabilitySlot[]>([]);
  protected readonly selected = signal<AvailabilitySlot | null>(null);
  protected readonly notes = signal('');
  protected readonly loading = signal(false);
  protected readonly booking = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly confirmed = signal<ReservationView | null>(null);
  protected readonly canBook = computed(() => this.auth.hasRole('CUSTOMER'));
  protected readonly returnUrl = computed(() => `/restaurantes/${this.restaurant().slug}`);

  protected readonly time = formatTime;
  protected readonly dayLabel = formatDay;
  protected readonly when = formatDateTime;
  private requestId = 0;

  constructor() {
    effect(() => {
      void this.loadSlots(this.restaurant().id, this.date(), this.partySize());
    });
  }

  protected selectDate(date: string): void {
    this.date.set(date);
  }

  protected setParty(size: number): void {
    this.partySize.set(Math.min(Math.max(1, size), this.restaurant().maxPartySize));
  }

  private async loadSlots(restaurantId: string, date: string, partySize: number): Promise<void> {
    const id = ++this.requestId;
    this.loading.set(true);
    this.error.set(null);
    this.selected.set(null);
    try {
      const availability = await this.restaurantsApi.availability(restaurantId, date, partySize);
      if (id === this.requestId) this.slots.set(availability.slots);
    } catch (e) {
      if (id === this.requestId) this.error.set(toApiError(e).message);
    } finally {
      if (id === this.requestId) this.loading.set(false);
    }
  }

  protected async book(): Promise<void> {
    const slot = this.selected();
    if (!slot) return;
    this.booking.set(true);
    try {
      const reservation = await this.reservationsApi.book({
        restaurantId: this.restaurant().id,
        startsAt: slot.startsAt,
        partySize: this.partySize(),
        notes: this.notes().trim() || undefined,
      });
      this.confirmed.set(reservation);
      this.toasts.success(`¡Listo! Tu código es ${reservation.code}`);
    } catch (e) {
      const error = toApiError(e);
      this.toasts.error(error.message);
      if (error.status === 401) await this.router.navigate(['/ingresar'], { queryParams: { volver: this.returnUrl() } });
      // El horario pudo ocuparse mientras decidía: refresca las horas disponibles.
      void this.loadSlots(this.restaurant().id, this.date(), this.partySize());
    } finally {
      this.booking.set(false);
    }
  }
}
