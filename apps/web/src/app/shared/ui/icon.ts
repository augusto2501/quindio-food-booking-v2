import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Trazos de 1,6 px en una caja de 20: un solo estilo para toda la interfaz. */
const PATHS = {
  'arrow-left': 'M12.5 4.5 7 10l5.5 5.5M7.5 10h9',
  'arrow-right': 'M7.5 4.5 13 10l-5.5 5.5M12.5 10h-9',
  minus: 'M5 10h10',
  plus: 'M10 5v10M5 10h10',
  star: 'M10 2.6l2.3 4.8 5.2.7-3.8 3.6.9 5.2L10 14.5l-4.6 2.4.9-5.2-3.8-3.6 5.2-.7z',
  check: 'M4.5 10.5l3.5 3.5 7.5-8',
} as const;

export type IconName = keyof typeof PATHS;

/** Ícono decorativo; el texto del control que lo contiene da el nombre accesible. */
@Component({
  selector: 'qfb-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 20 20" [style.width.px]="size()" [style.height.px]="size()">
      <path [attr.d]="d()" [attr.fill]="filled() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(16);
  protected readonly d = computed(() => PATHS[this.name()]);
  protected readonly filled = computed(() => this.name() === 'star');
}
