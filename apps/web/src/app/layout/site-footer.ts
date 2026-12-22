import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MUNICIPALITIES } from '@qfb/contracts';

@Component({
  selector: 'qfb-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <footer class="mt-24 bg-forest-900 text-paper">
      <div class="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <p class="font-display text-3xl leading-tight text-paper">Mesas con vista<br />al paisaje cultural cafetero.</p>
          <p class="mt-4 max-w-sm text-sm text-paper/60">
            Reservas confirmadas al instante en los doce municipios del Quindío.
          </p>
        </div>
        <div>
          <p class="text-xs font-bold tracking-[0.28em] text-gold-300 uppercase">Municipios</p>
          <ul class="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-paper/70">
            @for (m of municipalities; track m) {
              <li><a [routerLink]="['/restaurantes']" [queryParams]="{ municipio: m }" class="hover:text-gold-300">{{ m }}</a></li>
            }
          </ul>
        </div>
        <div class="text-sm text-paper/70">
          <p class="text-xs font-bold tracking-[0.28em] text-gold-300 uppercase">Plataforma</p>
          <ul class="mt-4 space-y-1.5">
            <li><a routerLink="/registro" [queryParams]="{ rol: 'restaurante' }" class="hover:text-gold-300">Registra tu restaurante</a></li>
            <li><a routerLink="/privacidad" class="hover:text-gold-300">Tratamiento de datos (Ley 1581)</a></li>
          </ul>
        </div>
      </div>
      <div class="border-t border-paper/10 py-6 text-center text-xs text-paper/40">
        © {{ year }} Quindío Food Booking · Proyecto formativo, versión 2
      </div>
    </footer>
  `,
})
export class SiteFooter {
  protected readonly municipalities = MUNICIPALITIES;
  protected readonly year = new Date().getFullYear();
}
