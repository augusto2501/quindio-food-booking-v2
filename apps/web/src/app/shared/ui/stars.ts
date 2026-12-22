import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';

const STAR = 'M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z';

/** Estrellas de solo lectura con relleno parcial (4,6 → cuatro llenas y una al 60 %). */
@Component({
  selector: 'qfb-stars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center', role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    <span class="relative inline-flex" aria-hidden="true">
      <span class="flex text-line">
        @for (i of five; track i) { <svg viewBox="0 0 24 24" [style.width.px]="size()" [style.height.px]="size()"><path [attr.d]="star" fill="currentColor" /></svg> }
      </span>
      <span class="absolute inset-y-0 left-0 flex overflow-hidden text-gold-500" [style.width.%]="fill()">
        @for (i of five; track i) { <svg viewBox="0 0 24 24" class="shrink-0" [style.width.px]="size()" [style.height.px]="size()"><path [attr.d]="star" fill="currentColor" /></svg> }
      </span>
    </span>
  `,
})
export class Stars {
  readonly value = input.required<number>();
  readonly size = input(16);
  protected readonly five = [1, 2, 3, 4, 5];
  protected readonly star = STAR;
  protected readonly fill = computed(() => Math.max(0, Math.min(5, this.value())) * 20);
  protected readonly label = computed(() => `${this.value().toLocaleString('es-CO', { maximumFractionDigits: 1 })} de 5 estrellas`);
}

const LABELS = ['', 'Muy mala', 'Regular', 'Buena', 'Muy buena', 'Excelente'];

/** Selector de 1 a 5 estrellas: grupo de radios accesible con teclado y lector de pantalla. */
@Component({
  selector: 'qfb-star-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset>
      <legend class="field-label">{{ legend() }}</legend>
      <div class="flex items-center gap-3">
        <div class="flex" (mouseleave)="hover.set(0)">
          @for (n of five; track n) {
            <label class="cursor-pointer p-0.5" (mouseenter)="hover.set(n)">
              <input type="radio" class="peer sr-only" [name]="name()" [value]="n" [checked]="value() === n" (change)="value.set(n)" />
              <svg viewBox="0 0 24 24" class="size-8 rounded-md transition duration-150 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-forest-700"
                [class]="n <= shown() ? 'scale-110 text-gold-500' : 'text-line hover:text-gold-300'" aria-hidden="true">
                <path [attr.d]="star" fill="currentColor" />
              </svg>
              <span class="sr-only">{{ n }} {{ n === 1 ? 'estrella' : 'estrellas' }}: {{ labels[n] }}</span>
            </label>
          }
        </div>
        <span class="min-w-24 text-sm font-semibold text-forest-900" aria-live="polite">{{ labels[shown()] }}</span>
      </div>
    </fieldset>
  `,
})
export class StarPicker {
  readonly value = model(0);
  readonly name = input('calificacion');
  readonly legend = input('Tu calificación');
  protected readonly hover = signal(0);
  protected readonly shown = computed(() => this.hover() || this.value());
  protected readonly five = [1, 2, 3, 4, 5];
  protected readonly labels = LABELS;
  protected readonly star = STAR;
}
