import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { cancelReservationSchema, REVIEW_RULES, type MyReviewView, type ReservationView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReservationsApi } from '../../core/api/reservations.api';
import { ReviewsApi } from '../../core/api/reviews.api';
import { ToastService } from '../../core/ui/toast.service';
import { formatDateTime } from '../../shared/format';
import { createFormErrors } from '../../shared/zod-form';
import { Spinner } from '../../shared/ui/spinner';
import { StatusBadge } from '../../shared/ui/status-badge';
import { Stars } from '../../shared/ui/stars';
import { MyExperiences } from './my-experiences';
import { ReviewForm } from './review-form';

@Component({
  selector: 'qfb-my-reservations-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Spinner, StatusBadge, Stars, ReviewForm, MyExperiences],
  template: `
    <section class="mx-auto max-w-4xl px-5 py-14 lg:px-8">
      <p class="eyebrow">Tu agenda</p>
      <h1 class="mt-3 text-5xl">Mis reservas</h1>

      @if (loading()) {
        <div class="mt-10"><qfb-spinner /></div>
      } @else if (error()) {
        <p class="mt-10 rounded-2xl bg-terracotta-50 p-6 text-terracotta-700" role="alert">{{ error() }}</p>
      } @else {
        <h2 class="mt-12 text-2xl">Próximas</h2>
        @if (upcoming().length) {
          <ol class="mt-5 space-y-4">
            @for (r of upcoming(); track r.id) {
              <li class="card grid gap-5 p-6 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                <div class="rounded-2xl bg-forest-900 px-4 py-3 text-center text-cream">
                  <span class="block text-[0.65rem] font-bold tracking-[0.2em] text-gold-300 uppercase">Código</span>
                  <span class="font-display text-lg">{{ r.code }}</span>
                </div>
                <div>
                  <p class="font-display text-2xl text-forest-900">{{ r.restaurantName }}</p>
                  <p class="mt-1 text-sm text-ink-soft capitalize">{{ when(r.startsAt) }}</p>
                  <p class="text-sm text-ink-soft">{{ r.partySize }} {{ r.partySize === 1 ? 'persona' : 'personas' }} · {{ r.tableLabel }}</p>
                </div>
                <div class="flex flex-col items-start gap-2 sm:items-end">
                  <qfb-status-badge [status]="r.status" />
                  @if (r.canCancel) {
                    <button type="button" class="btn-danger !px-4 !py-2" (click)="startCancel(r)">Cancelar</button>
                  } @else {
                    <span class="text-xs text-ink-soft">Ya no se puede cancelar en línea</span>
                  }
                </div>
                @if (cancelling()?.id === r.id) {
                  <form class="border-t border-line pt-5 sm:col-span-3" (submit)="confirmCancel($event, r)">
                    <label class="field-label" [attr.for]="'motivo-' + r.id">¿Por qué cancelas?</label>
                    <div class="flex flex-col gap-3 sm:flex-row">
                      <input [id]="'motivo-' + r.id" class="field-input" maxlength="200" placeholder="Ej. cambio de planes" [attr.aria-invalid]="!!form.errors()['reason']" (input)="reason.set($any($event.target).value)" />
                      <button type="submit" class="btn-danger" [disabled]="busy()">Confirmar cancelación</button>
                      <button type="button" class="btn-ghost" (click)="cancelling.set(null)">Volver</button>
                    </div>
                    @if (form.errors()['reason']) { <p class="field-error" role="alert">Escribe un motivo (mínimo 3 caracteres).</p> }
                  </form>
                }
              </li>
            }
          </ol>
        } @else {
          <div class="mt-5 rounded-3xl border border-dashed border-line p-10 text-center">
            <p class="font-display text-2xl text-forest-900">No tienes reservas próximas.</p>
            <a routerLink="/restaurantes" class="btn-primary mt-6">Buscar mesa</a>
          </div>
        }

        <qfb-my-experiences />

        @if (past().length) {
          <h2 class="mt-14 text-2xl">Historial de mesas</h2>
          <ul class="mt-5 divide-y divide-line rounded-3xl border border-line bg-cream">
            @for (r of past(); track r.id) {
              <li class="px-6 py-4 text-sm">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <span><strong class="text-forest-900">{{ r.restaurantName }}</strong> <span class="text-ink-soft capitalize">· {{ when(r.startsAt) }}</span></span>
                  <span class="flex items-center gap-3">
                    @if (reviewOf(r.id); as review) {
                      <qfb-stars [value]="review.rating" [size]="14" />
                    } @else if (canReview(r) && writing() !== r.id) {
                      <button type="button" class="btn-primary !px-4 !py-1.5 !text-xs" (click)="writing.set(r.id)">Calificar visita</button>
                    }
                    <qfb-status-badge [status]="r.status" />
                  </span>
                </div>
                @if (writing() === r.id) {
                  <div class="mt-4">
                    <qfb-review-form [reservation]="r" (saved)="onReviewed($event)" (cancelled)="writing.set(null)" />
                  </div>
                }
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class MyReservationsPage {
  private readonly api = inject(ReservationsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly toasts = inject(ToastService);

  protected readonly reservations = signal<ReservationView[]>([]);
  protected readonly reviews = signal<MyReviewView[]>([]);
  protected readonly writing = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly cancelling = signal<ReservationView | null>(null);
  protected readonly reason = signal('');
  protected readonly busy = signal(false);
  protected readonly form = createFormErrors();
  protected readonly when = formatDateTime;

  protected readonly upcoming = computed(() =>
    this.reservations()
      .filter((r) => r.status === 'CONFIRMED' && new Date(r.endsAt) > new Date())
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  );
  protected readonly past = computed(() => {
    const upcomingIds = new Set(this.upcoming().map((r) => r.id));
    return this.reservations()
      .filter((r) => !upcomingIds.has(r.id))
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [reservations, reviews] = await Promise.all([this.api.mine(), this.reviewsApi.mine()]);
      this.reservations.set(reservations);
      this.reviews.set(reviews);
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  protected reviewOf(reservationId: string): MyReviewView | undefined {
    return this.reviews().find((r) => r.reservationId === reservationId);
  }

  /** Solo visitas cumplidas y dentro del plazo; la API vuelve a verificarlo. */
  protected canReview(r: ReservationView): boolean {
    const days = (Date.now() - new Date(r.startsAt).getTime()) / 86_400_000;
    return r.status === 'COMPLETED' && days <= REVIEW_RULES.windowDays;
  }

  protected onReviewed(review: MyReviewView): void {
    this.reviews.update((list) => [review, ...list]);
    this.writing.set(null);
  }

  protected startCancel(reservation: ReservationView): void {
    this.form.clear();
    this.reason.set('');
    this.cancelling.set(reservation);
  }

  protected async confirmCancel(event: Event, reservation: ReservationView): Promise<void> {
    event.preventDefault();
    const input = this.form.validate(cancelReservationSchema, { reason: this.reason() });
    if (!input) return;
    this.busy.set(true);
    try {
      const updated = await this.api.cancel(reservation.id, input.reason);
      this.reservations.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      this.cancelling.set(null);
      this.toasts.success('Reserva cancelada. Avisamos al restaurante.');
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }
}
