import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ReservationStatus } from '@qfb/contracts';

const STATUS: Record<ReservationStatus, { label: string; css: string }> = {
  CONFIRMED: { label: 'Confirmada', css: 'bg-forest-50 text-forest-700 ring-forest-100' },
  CANCELLED: { label: 'Cancelada', css: 'bg-terracotta-50 text-terracotta-700 ring-terracotta-100' },
  COMPLETED: { label: 'Cumplida', css: 'bg-paper-deep text-ink-soft ring-line' },
  NO_SHOW: { label: 'No asistió', css: 'bg-paper-deep text-danger ring-line' },
};

@Component({
  selector: 'qfb-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1" [class]="view().css">{{ view().label }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<ReservationStatus>();
  protected readonly view = computed(() => STATUS[this.status()]);
}
