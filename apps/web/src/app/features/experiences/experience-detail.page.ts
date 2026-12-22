import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { EXPERIENCE_RULES, type ExperienceBookingView, type ExperienceView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ExperiencesApi } from '../../core/api/experiences.api';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { formatCop, formatDateTime, formatDuration } from '../../shared/format';
import { asPhotoKey, PHOTOS, photoFocus, photoSrc, photoSrcSet } from '../../shared/photos';
import { Spinner } from '../../shared/ui/spinner';
import { Icon } from '../../shared/ui/icon';

@Component({
  selector: 'qfb-experience-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Spinner, Icon],
  template: `
    @if (notFound()) {
      <section class="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 class="text-4xl">Esta experiencia no está disponible</h1>
        <p class="mt-4 text-ink-soft">Puede que ya haya pasado o que el restaurante la haya retirado.</p>
        <a routerLink="/experiencias" class="btn-primary mt-8">Ver experiencias</a>
      </section>
    } @else if (experience(); as e) {
      <header class="relative isolate overflow-hidden bg-forest-900">
        @if (photo(); as key) {
          <img class="absolute inset-0 -z-10 size-full object-cover opacity-70" [src]="src(key)" [srcset]="srcset(key)" sizes="100vw"
            [style.object-position]="focus(key)" [alt]="alt(key)" width="1600" height="900" fetchpriority="high" />
        }
        <div class="absolute inset-0 -z-10 bg-gradient-to-t from-forest-900 via-forest-900/60 to-forest-900/10"></div>
        <div class="mx-auto max-w-7xl px-5 pt-32 pb-12 lg:px-8">
          <a routerLink="/experiencias" class="inline-flex items-center gap-1.5 transition-[gap] duration-200 hover:gap-2.5 text-sm font-semibold text-cream/80 hover:text-cream"><qfb-icon name="arrow-left" /> Todas las experiencias</a>
          <p class="mt-6 chip !border-cream/30 !bg-cream/10 !text-cream">{{ e.kind }}</p>
          <h1 class="mt-4 max-w-3xl text-5xl leading-[1.05] text-cream md:text-6xl">{{ e.title }}</h1>
          <p class="mt-4 text-lg text-cream/85">
            Organiza <a class="font-semibold underline decoration-gold-300 underline-offset-4 hover:text-gold-300" [routerLink]="['/restaurantes', e.host.slug]">{{ e.host.name }}</a> · {{ e.host.municipality }}
          </p>
        </div>
      </header>

      <div class="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 py-14 lg:grid-cols-[minmax(0,1fr)_24rem] lg:px-8">
        <div class="min-w-0 space-y-10">
          <dl class="grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-3">
            <div class="bg-cream p-5"><dt class="field-label">Cuándo</dt><dd class="font-semibold first-letter:uppercase">{{ when(e.startsAt) }}</dd></div>
            <div class="bg-cream p-5"><dt class="field-label">Duración</dt><dd class="font-semibold">{{ duration(e.durationMinutes) }}</dd></div>
            <div class="bg-cream p-5"><dt class="field-label">Cupos</dt><dd class="font-semibold">{{ e.seatsLeft }} de {{ e.capacity }} disponibles</dd></div>
          </dl>
          <section aria-labelledby="titulo-descripcion">
            <h2 id="titulo-descripcion" class="text-3xl">De qué se trata</h2>
            <p class="mt-4 text-lg leading-relaxed whitespace-pre-line text-ink">{{ e.description }}</p>
          </section>
        </div>

        <aside class="h-fit lg:sticky lg:top-24" aria-labelledby="titulo-inscripcion">
          <div class="card p-6">
            <h2 id="titulo-inscripcion" class="text-2xl">Reserva tu cupo</h2>
            <p class="mt-2"><span class="font-display text-4xl text-forest-900">{{ e.priceCop === 0 ? 'Gratis' : cop(e.priceCop) }}</span>
              @if (e.priceCop > 0) { <span class="text-sm text-ink-soft"> por persona</span> }</p>

            @if (booked(); as b) {
              <div class="mt-6 rounded-2xl bg-forest-50 p-5" role="status">
                <p class="font-semibold text-forest-900">¡Listo! Tu cupo está asegurado.</p>
                <p class="mt-1 text-sm text-forest-700">Código <strong>{{ b.code }}</strong> · {{ b.seats }} {{ b.seats === 1 ? 'cupo' : 'cupos' }} · {{ b.totalCop === 0 ? 'sin costo' : cop(b.totalCop) + ' a pagar en el lugar' }}</p>
                <a routerLink="/mis-reservas" class="btn-forest mt-4 w-full">Ver mis reservas</a>
              </div>
            } @else if (e.status === 'CANCELLED') {
              <p class="mt-6 rounded-2xl bg-terracotta-50 p-4 text-sm text-terracotta-700">El restaurante canceló esta experiencia.</p>
            } @else if (e.seatsLeft === 0) {
              <p class="mt-6 rounded-2xl bg-paper-deep p-4 text-sm text-ink-soft">Los cupos se agotaron. Mira otras fechas en la página de experiencias.</p>
            } @else {
              <div class="mt-6">
                <span class="field-label" id="cupos-label">Cupos</span>
                <div class="flex items-center justify-between rounded-2xl border border-line bg-paper p-2" role="group" aria-labelledby="cupos-label">
                  <button type="button" class="grid size-11 place-items-center rounded-xl bg-cream text-xl font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-40" [disabled]="seats() <= 1" (click)="seats.set(seats() - 1)" aria-label="Quitar un cupo"><qfb-icon name="minus" /></button>
                  <output class="font-display text-3xl text-forest-900" aria-live="polite">{{ seats() }}</output>
                  <button type="button" class="grid size-11 place-items-center rounded-xl bg-cream text-xl font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-40" [disabled]="seats() >= maxSeats()" (click)="seats.set(seats() + 1)" aria-label="Agregar un cupo"><qfb-icon name="plus" /></button>
                </div>
                <p class="mt-2 flex justify-between text-sm"><span class="text-ink-soft">Total a pagar en el lugar</span><strong class="text-forest-900">{{ total() === 0 ? 'Sin costo' : cop(total()) }}</strong></p>
              </div>
              @if (auth.hasRole('CUSTOMER')) {
                <button type="button" class="btn-primary mt-6 w-full" [disabled]="busy()" (click)="book(e)">{{ busy() ? 'Reservando…' : 'Reservar ' + seats() + (seats() === 1 ? ' cupo' : ' cupos') }}</button>
              } @else if (auth.isAuthenticated()) {
                <p class="mt-6 rounded-2xl bg-paper-deep p-4 text-sm text-ink-soft">Las inscripciones se hacen con una cuenta de cliente.</p>
              } @else {
                <a class="btn-primary mt-6 w-full" routerLink="/ingresar" [queryParams]="{ volver: '/experiencias/' + e.id }">Ingresa para reservar</a>
              }
              <p class="mt-3 text-center text-xs text-ink-soft">Cancelación gratuita hasta {{ cancelHours }} horas antes</p>
            }
          </div>
        </aside>
      </div>
    } @else {
      <div class="py-24"><qfb-spinner /></div>
    }
  `,
})
export class ExperienceDetailPage {
  readonly id = input.required<string>();

  private readonly api = inject(ExperiencesApi);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  protected readonly auth = inject(AuthStore);

  protected readonly experience = signal<ExperienceView | null>(null);
  protected readonly notFound = signal(false);
  protected readonly booked = signal<ExperienceBookingView | null>(null);
  protected readonly seats = signal(1);
  protected readonly busy = signal(false);
  protected readonly cancelHours = EXPERIENCE_RULES.customerCancelUntilHours;

  protected readonly photo = computed(() => asPhotoKey(this.experience()?.photo));
  protected readonly maxSeats = computed(() => Math.min(EXPERIENCE_RULES.seatsPerBookingMax, this.experience()?.seatsLeft ?? 1));
  protected readonly total = computed(() => this.seats() * (this.experience()?.priceCop ?? 0));

  protected readonly when = formatDateTime;
  protected readonly duration = formatDuration;
  protected readonly cop = formatCop;
  protected readonly src = photoSrc;
  protected readonly srcset = photoSrcSet;
  protected readonly focus = photoFocus;
  protected readonly alt = (key: keyof typeof PHOTOS) => PHOTOS[key].alt;

  constructor() {
    effect(() => {
      this.api
        .detail(this.id())
        .then((e) => {
          this.experience.set(e);
          this.title.setTitle(`${e.title} · ${e.host.name} | Quindío Food Booking`);
        })
        .catch(() => this.notFound.set(true));
    });
  }

  protected async book(e: ExperienceView): Promise<void> {
    this.busy.set(true);
    try {
      const booking = await this.api.book(e.id, this.seats());
      this.booked.set(booking);
      this.experience.set({ ...e, seatsLeft: e.seatsLeft - booking.seats });
      this.toasts.success('Cupo reservado. Te enviamos la confirmación por correo.');
    } catch (err) {
      const error = toApiError(err);
      if (error.status === 401) {
        await this.router.navigate(['/ingresar'], { queryParams: { volver: `/experiencias/${e.id}` } });
        return;
      }
      this.toasts.error(error.message);
      // Si alguien tomó los cupos mientras tanto, se muestra la cifra real.
      this.api.detail(e.id).then((fresh) => this.experience.set(fresh)).catch(() => undefined);
    } finally {
      this.busy.set(false);
    }
  }
}
