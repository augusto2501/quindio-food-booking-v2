import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { STATS_RANGES, type RestaurantStats } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReservationsApi } from '../../core/api/reservations.api';
import { formatDay, formatTime, weekdayName } from '../../shared/format';
import { Spinner } from '../../shared/ui/spinner';

/** Tope "redondo" del eje: 7 → 8, 23 → 25, 140 → 150. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  const nice = [1, 2, 2.5, 5, 10].map((f) => f * step).find((n) => n >= value) ?? value;
  return nice;
}

const percent = (value: number | null) =>
  value === null ? '—' : value.toLocaleString('es-CO', { style: 'percent', maximumFractionDigits: 1 });

interface Bar {
  key: string;
  label: string;
  detail: string;
  value: number;
}

/**
 * Tablero del restaurante. Una serie por gráfico (sin leyenda), columnas
 * finas que crecen desde la base, ejes discretos, tooltip al pasar o enfocar,
 * y la tabla con los mismos datos para quien no ve el gráfico.
 */
@Component({
  selector: 'qfb-stats-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner],
  styles: `
    .col { transition: transform 600ms var(--ease-out-expo); transform-origin: bottom; }
    @media (prefers-reduced-motion: reduce) { .col { transition: none; } }
  `,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="text-2xl">Cómo va tu restaurante</h2>
        @if (stats(); as s) { <p class="mt-1 text-sm text-ink-soft">Del {{ day(s.from) }} al {{ day(s.to) }} · hora de Colombia</p> }
      </div>
      <div class="flex rounded-full border border-line bg-cream p-1" role="group" aria-label="Rango de fechas">
        @for (d of ranges; track d) {
          <button type="button" class="rounded-full px-4 py-1.5 text-sm font-semibold transition"
            [class]="days() === d ? 'bg-forest-900 text-cream' : 'text-ink-soft hover:text-forest-900'"
            [attr.aria-pressed]="days() === d" (click)="days.set(d)">{{ d }} días</button>
        }
      </div>
    </div>

    @if (error()) {
      <p class="mt-6 rounded-2xl bg-terracotta-50 p-5 text-terracotta-700" role="alert">{{ error() }}</p>
    } @else if (stats(); as s) {
      <dl class="mt-6 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        <div class="bg-cream p-5">
          <dt class="text-sm text-ink-soft">Reservas</dt>
          <dd class="mt-1 text-4xl font-semibold text-forest-900">{{ s.totals.reservations }}</dd>
          <dd class="text-xs text-ink-soft">sin contar {{ s.totals.cancelled }} canceladas</dd>
        </div>
        <div class="bg-cream p-5">
          <dt class="text-sm text-ink-soft">Personas esperadas</dt>
          <dd class="mt-1 text-4xl font-semibold text-forest-900">{{ s.totals.covers }}</dd>
          <dd class="text-xs text-ink-soft">{{ avgParty() }} por mesa en promedio</dd>
        </div>
        <div class="bg-cream p-5">
          <dt class="text-sm text-ink-soft">Inasistencia</dt>
          <dd class="mt-1 text-4xl font-semibold" [class]="noShowTone()">{{ pct(s.noShowRate) }}</dd>
          <dd class="text-xs text-ink-soft">{{ s.totals.noShow }} de {{ s.totals.completed + s.totals.noShow }} reservas cerradas</dd>
        </div>
        <div class="bg-cream p-5">
          <dt class="text-sm text-ink-soft">Próximas confirmadas</dt>
          <dd class="mt-1 text-4xl font-semibold text-forest-900">{{ s.totals.upcoming }}</dd>
          <dd class="text-xs text-ink-soft">desde hoy en adelante</dd>
        </div>
      </dl>

      <figure class="card mt-6 p-6">
        <figcaption class="flex flex-wrap items-baseline justify-between gap-2">
          <span class="font-semibold text-forest-900">Reservas por día</span>
          <span class="text-xs text-ink-soft">Canceladas excluidas</span>
        </figcaption>
        <div class="relative mt-6 h-56 pl-9">
          @for (t of dayTicks(); track t) {
            <div class="pointer-events-none absolute right-0 left-9 border-t border-line" [style.bottom.%]="(t / dayMax()) * 100">
              <span class="absolute -top-2 -left-9 w-7 text-right text-[0.7rem] text-ink-soft tabular-nums">{{ t }}</span>
            </div>
          }
          <div class="relative flex h-full items-end gap-0.5" (mouseleave)="hovered.set(null)">
            @for (b of dayBars(); track b.key) {
              <button type="button" class="group relative flex h-full min-w-0 flex-1 items-end justify-center outline-none"
                [attr.aria-label]="b.label + ': ' + b.value + ' reservas, ' + b.detail"
                (mouseenter)="hovered.set(b)" (focus)="hovered.set(b)" (blur)="hovered.set(null)">
                <span class="col block w-full max-w-6 rounded-t-[4px] bg-forest-500 group-hover:bg-forest-700 group-focus-visible:bg-forest-700"
                  [style.height.%]="(b.value / dayMax()) * 100" [class.opacity-30]="hovered() && hovered()!.key !== b.key"></span>
              </button>
            }
          </div>
          @if (hovered(); as h) {
            <div class="pointer-events-none absolute -top-3 right-0 rounded-xl bg-forest-900 px-3 py-2 text-xs text-cream shadow-(--shadow-float)" role="status">
              <strong class="inline-block first-letter:uppercase">{{ h.label }}</strong> · {{ h.value }} {{ h.value === 1 ? 'reserva' : 'reservas' }} · {{ h.detail }}
            </div>
          }
        </div>
        <div class="mt-2 flex justify-between pl-9 text-[0.7rem] text-ink-soft">
          <span class="first-letter:uppercase">{{ day(s.from) }}</span><span class="first-letter:uppercase">{{ day(s.to) }}</span>
        </div>
      </figure>

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <figure class="card p-6">
          <figcaption class="font-semibold text-forest-900">Horas de llegada</figcaption>
          <ul class="mt-5 space-y-2">
            @for (b of hourBars(); track b.key) {
              <li class="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-sm">
                <span class="text-ink-soft">{{ b.label }}</span>
                <span class="h-5"><span class="col block h-full max-w-full rounded-r-[4px] bg-terracotta-500" [style.width.%]="(b.value / hourMax()) * 100"></span></span>
                <span class="text-right font-semibold text-forest-900 tabular-nums">{{ b.value }}</span>
              </li>
            } @empty {
              <li class="text-sm text-ink-soft">Sin reservas en este rango.</li>
            }
          </ul>
        </figure>
        <figure class="card p-6">
          <figcaption class="font-semibold text-forest-900">Días de la semana</figcaption>
          <ul class="mt-5 space-y-2">
            @for (b of weekdayBars(); track b.key) {
              <li class="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-sm">
                <span class="text-ink-soft">{{ b.label }}</span>
                <span class="h-5"><span class="col block h-full max-w-full rounded-r-[4px] bg-forest-500" [style.width.%]="(b.value / weekdayMax()) * 100"></span></span>
                <span class="text-right font-semibold text-forest-900 tabular-nums">{{ b.value }}</span>
              </li>
            }
          </ul>
        </figure>
      </div>

      <details class="mt-6 rounded-3xl border border-line bg-cream p-5 text-sm">
        <summary class="cursor-pointer font-semibold text-forest-900">Ver los datos en tabla</summary>
        <div class="mt-4 max-h-80 overflow-auto">
          <table class="w-full text-left tabular-nums">
            <thead class="sticky top-0 bg-cream text-ink-soft"><tr><th class="py-2 font-semibold">Día</th><th class="py-2 text-right font-semibold">Reservas</th><th class="py-2 text-right font-semibold">Personas</th></tr></thead>
            <tbody class="divide-y divide-line">
              @for (d of s.byDay; track d.date) {
                <tr><td class="py-1.5 first-letter:uppercase">{{ day(d.date) }}</td><td class="py-1.5 text-right">{{ d.reservations }}</td><td class="py-1.5 text-right">{{ d.covers }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </details>
    } @else {
      <div class="mt-10"><qfb-spinner label="Calculando…" /></div>
    }
  `,
})
export class StatsDashboard {
  readonly restaurantId = input.required<string>();

  private readonly api = inject(ReservationsApi);
  protected readonly ranges = STATS_RANGES;
  protected readonly days = signal<number>(30);
  protected readonly stats = signal<RestaurantStats | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly hovered = signal<Bar | null>(null);
  protected readonly day = formatDay;
  protected readonly pct = percent;

  protected readonly dayBars = computed<Bar[]>(() =>
    (this.stats()?.byDay ?? []).map((d) => ({
      key: d.date,
      label: formatDay(d.date),
      detail: `${d.covers} ${d.covers === 1 ? 'persona' : 'personas'}`,
      value: d.reservations,
    })),
  );
  protected readonly dayMax = computed(() => niceMax(Math.max(0, ...this.dayBars().map((b) => b.value))));
  protected readonly dayTicks = computed(() => {
    const max = this.dayMax();
    return [0, max / 2, max].filter((t) => Number.isInteger(t));
  });

  /** Solo el tramo de horas con actividad (de la primera a la última), sin filas vacías alrededor. */
  protected readonly hourBars = computed<Bar[]>(() => {
    const hours = this.stats()?.byHour ?? [];
    const active = hours.filter((h) => h.reservations > 0).map((h) => h.hour);
    if (active.length === 0) return [];
    const [first, last] = [Math.min(...active), Math.max(...active)];
    return hours
      .filter((h) => h.hour >= first && h.hour <= last)
      .map((h) => ({ key: String(h.hour), label: formatTime(`${String(h.hour).padStart(2, '0')}:00`), detail: '', value: h.reservations }));
  });
  protected readonly hourMax = computed(() => Math.max(1, ...this.hourBars().map((b) => b.value)));

  /** Lunes primero, como se lee la semana en Colombia. */
  protected readonly weekdayBars = computed<Bar[]>(() => {
    const byWeekday = this.stats()?.byWeekday ?? [];
    return [1, 2, 3, 4, 5, 6, 0].map((w) => ({
      key: String(w),
      label: weekdayName(w),
      detail: '',
      value: byWeekday.find((x) => x.weekday === w)?.reservations ?? 0,
    }));
  });
  protected readonly weekdayMax = computed(() => Math.max(1, ...this.weekdayBars().map((b) => b.value)));

  protected readonly avgParty = computed(() => {
    const t = this.stats()?.totals;
    return t && t.reservations ? (t.covers / t.reservations).toLocaleString('es-CO', { maximumFractionDigits: 1 }) : '0';
  });
  /** Semántico: por encima del 15 % la inasistencia es un problema. */
  protected readonly noShowTone = computed(() => ((this.stats()?.noShowRate ?? 0) > 0.15 ? 'text-danger' : 'text-forest-900'));

  constructor() {
    effect(() => {
      const [id, days] = [this.restaurantId(), this.days()];
      this.api
        .stats(id, days)
        .then((s) => {
          this.error.set(null);
          this.stats.set(s);
        })
        .catch((e: unknown) => this.error.set(toApiError(e).message));
    });
  }
}
