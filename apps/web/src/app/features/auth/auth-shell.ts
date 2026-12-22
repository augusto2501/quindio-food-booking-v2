import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Marco común de ingreso y registro: panel editorial + formulario. */
@Component({
  selector: 'qfb-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto grid max-w-6xl gap-0 px-5 py-14 lg:grid-cols-2 lg:px-8">
      <div class="relative hidden overflow-hidden rounded-l-[2.5rem] bg-forest-900 p-12 text-cream lg:block">
        <svg class="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 400 600" aria-hidden="true">
          <g stroke="#ead199" fill="none" stroke-width="1.4">
            <path d="M-20 520 C 80 420 160 460 240 380 S 360 300 440 320" />
            <path d="M-20 560 C 80 460 160 500 240 420 S 360 340 440 360" />
            <path d="M-20 480 C 80 380 160 420 240 340 S 360 260 440 280" />
          </g>
        </svg>
        <p class="relative text-xs font-bold tracking-[0.28em] text-gold-300 uppercase">{{ kicker() }}</p>
        <p class="relative mt-6 font-display text-5xl leading-tight text-cream">{{ quote() }}</p>
      </div>
      <div class="card rounded-[2.5rem] p-8 sm:p-12 lg:rounded-l-none">
        <ng-content />
      </div>
    </section>
  `,
})
export class AuthShell {
  readonly kicker = input.required<string>();
  readonly quote = input.required<string>();
}
