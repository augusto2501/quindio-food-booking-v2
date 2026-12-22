import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'qfb-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-3 text-sm text-ink-soft" role="status">
      <span class="size-4 animate-spin rounded-full border-2 border-forest-100 border-t-forest-700"></span>
      {{ label() }}
    </span>
  `,
})
export class Spinner {
  readonly label = input('Cargando…');
}
