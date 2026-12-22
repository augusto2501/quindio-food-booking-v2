import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { TABLE_CAPACITY_MAX, tableSchema, type TableInput, type TableView } from '@qfb/contracts';

export interface TableChange {
  tableId: string | null;
  table: Required<TableInput>;
}

@Component({
  selector: 'qfb-tables-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tables().length) {
      <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        @for (t of tables(); track t.id) {
          <li class="flex items-center justify-between rounded-2xl border border-line bg-cream p-4" [class.opacity-60]="!t.active">
            <div>
              <p class="font-display text-xl text-forest-900">{{ t.label }}</p>
              <p class="text-xs text-ink-soft">{{ t.capacity }} {{ t.capacity === 1 ? 'puesto' : 'puestos' }} · {{ t.active ? 'Activa' : 'Inactiva' }}</p>
            </div>
            <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" [disabled]="busy()"
              (click)="change.emit({ tableId: t.id, table: { label: t.label, capacity: t.capacity, active: !t.active } })">
              {{ t.active ? 'Desactivar' : 'Activar' }}
            </button>
          </li>
        }
      </ul>
    } @else {
      <p class="rounded-2xl bg-paper-deep p-4 text-sm text-ink-soft">Agrega al menos una mesa para poder publicar.</p>
    }

    <form class="mt-6 flex flex-col gap-3 rounded-2xl border border-dashed border-line p-4 sm:flex-row sm:items-end" novalidate (submit)="add($event)">
      <div class="flex-1">
        <label class="field-label" for="t-label">Etiqueta</label>
        <input id="t-label" class="field-input" maxlength="30" placeholder="Mesa 5, Terraza…" [value]="label()" (input)="label.set($any($event.target).value)" />
      </div>
      <div class="w-32">
        <label class="field-label" for="t-cap">Puestos</label>
        <input id="t-cap" type="number" min="1" [max]="maxCapacity" class="field-input" [value]="capacity()" (input)="capacity.set(+$any($event.target).value)" />
      </div>
      <button type="submit" class="btn-forest" [disabled]="busy()">Agregar mesa</button>
    </form>
    @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
  `,
})
export class TablesEditor {
  readonly tables = input.required<TableView[]>();
  readonly busy = input(false);
  readonly change = output<TableChange>();

  protected readonly maxCapacity = TABLE_CAPACITY_MAX;
  protected readonly label = signal('');
  protected readonly capacity = signal(4);
  protected readonly error = signal<string | null>(null);

  protected add(event: Event): void {
    event.preventDefault();
    const result = tableSchema.safeParse({ label: this.label(), capacity: this.capacity(), active: true });
    if (!result.success) {
      this.error.set(result.error.issues[0]?.message ?? 'Mesa inválida');
      return;
    }
    this.error.set(null);
    this.change.emit({ tableId: null, table: result.data });
    this.label.set('');
  }
}
