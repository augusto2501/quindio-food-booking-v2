import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Etiqueta + control + error, accesible: el error se asocia al control con aria-describedby. */
@Component({
  selector: 'qfb-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field-label" [attr.for]="for()">{{ label() }}</label>
    <ng-content />
    @if (hint() && !error()) {
      <p class="mt-1.5 text-xs text-ink-soft" [id]="for() + '-hint'">{{ hint() }}</p>
    }
    @if (error()) {
      <p class="field-error" [id]="for() + '-error'" role="alert">{{ error() }}</p>
    }
  `,
})
export class Field {
  readonly label = input.required<string>();
  readonly for = input.required<string>();
  readonly error = input<string | undefined>();
  readonly hint = input<string | undefined>();
}
