import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'qfb-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="mx-auto max-w-2xl px-5 py-28 text-center">
      <p class="font-display text-[8rem] leading-none text-terracotta-600">404</p>
      <h1 class="mt-4 text-4xl">Esta mesa no existe.</h1>
      <p class="mt-3 text-ink-soft">La página que buscas no está en el menú.</p>
      <a routerLink="/" class="btn-forest mt-8">Volver al inicio</a>
    </section>
  `,
})
export class NotFoundPage {}
