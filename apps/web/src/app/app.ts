import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteFooter } from './layout/site-footer';
import { SiteHeader } from './layout/site-header';
import { ToastOutlet } from './layout/toast-outlet';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SiteHeader, SiteFooter, ToastOutlet],
  template: `
    <a href="#contenido" class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-forest-900 focus:px-4 focus:py-2 focus:text-cream">
      Saltar al contenido
    </a>
    <qfb-site-header />
    <main id="contenido" tabindex="-1" class="outline-none">
      <router-outlet />
    </main>
    <qfb-site-footer />
    <qfb-toast-outlet />
  `,
})
export class App {}
