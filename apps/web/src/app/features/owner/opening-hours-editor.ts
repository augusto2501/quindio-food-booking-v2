import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { openingHoursSchema, type OpeningPeriod } from '@qfb/contracts';
import { weekdayName } from '../../shared/format';

interface DayRow {
  weekday: number;
  open: boolean;
  opens: string;
  closes: string;
}

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

@Component({
  selector: 'qfb-opening-hours-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="space-y-3" (submit)="submit($event)">
      @for (row of rows(); track row.weekday) {
        <div class="grid grid-cols-[7rem_auto_1fr] items-center gap-4 rounded-2xl border border-line bg-cream px-4 py-3">
          <span class="font-semibold">{{ name(row.weekday) }}</span>
          <label class="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" class="size-4 accent-forest-700" [checked]="row.open" (change)="update(row.weekday, { open: $any($event.target).checked })" />
            {{ row.open ? 'Abierto' : 'Cerrado' }}
          </label>
          @if (row.open) {
            <div class="flex items-center gap-2 text-sm">
              <label class="sr-only" [attr.for]="'abre-' + row.weekday">Abre {{ name(row.weekday) }}</label>
              <input [id]="'abre-' + row.weekday" type="time" step="1800" class="field-input !py-2" [value]="row.opens" (change)="update(row.weekday, { opens: $any($event.target).value })" />
              <span aria-hidden="true">–</span>
              <label class="sr-only" [attr.for]="'cierra-' + row.weekday">Cierra {{ name(row.weekday) }}</label>
              <input [id]="'cierra-' + row.weekday" type="time" step="1800" class="field-input !py-2" [value]="row.closes" (change)="update(row.weekday, { closes: $any($event.target).value })" />
            </div>
          }
        </div>
      }
      @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
      <button type="submit" class="btn-forest" [disabled]="busy()">{{ busy() ? 'Guardando…' : 'Guardar horario' }}</button>
    </form>
  `,
})
export class OpeningHoursEditor {
  readonly initial = input<OpeningPeriod[]>([]);
  readonly busy = input(false);
  readonly save = output<OpeningPeriod[]>();

  protected readonly rows = signal<DayRow[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly name = weekdayName;

  constructor() {
    effect(() => {
      const periods = this.initial();
      this.rows.set(
        WEEK_ORDER.map((weekday) => {
          const p = periods.find((x) => x.weekday === weekday);
          return { weekday, open: !!p, opens: p?.opens ?? '12:00', closes: p?.closes ?? '22:00' };
        }),
      );
    });
  }

  protected update(weekday: number, change: Partial<DayRow>): void {
    this.rows.update((rows) => rows.map((r) => (r.weekday === weekday ? { ...r, ...change } : r)));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const periods = this.rows()
      .filter((r) => r.open)
      .map(({ weekday, opens, closes }) => ({ weekday, opens, closes }));
    const result = openingHoursSchema.safeParse(periods);
    if (!result.success) {
      this.error.set(result.error.issues[0]?.message ?? 'Horario inválido');
      return;
    }
    this.error.set(null);
    this.save.emit(result.data);
  }
}
