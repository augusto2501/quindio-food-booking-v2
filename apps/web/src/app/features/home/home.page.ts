import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MUNICIPALITIES, type MunicipalityCount, type RestaurantSummary } from '@qfb/contracts';
import { RestaurantsApi } from '../../core/api/restaurants.api';
import { RestaurantCard } from '../../shared/ui/restaurant-card';
import { PHOTOS, photoFocus, photoSrc, photoSrcSet } from '../../shared/photos';

/** Cuántos municipios se muestran en la franja de la portada. */
const FEATURED_LIMIT = 6;

@Component({
  selector: 'qfb-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RestaurantCard],
  template: `
    <!-- Portada editorial: titular grande a la izquierda, "menú del día" superpuesto a la derecha -->
    <section class="relative overflow-hidden" aria-labelledby="titulo-portada">
      <div class="mx-auto grid max-w-7xl gap-12 px-5 pt-16 pb-24 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pt-24">
        <div class="animate-rise">
          <p class="eyebrow">Paisaje Cultural Cafetero · Quindío</p>
          <h1 id="titulo-portada" class="mt-5 text-[clamp(2.8rem,1.2rem+5.6vw,6rem)] leading-[0.95] font-semibold">
            Tu mesa entre <em class="font-normal text-terracotta-600 italic">montañas</em> y cafetales.
          </h1>
          <p class="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            Reserva en las fondas, cafés de autor y cocinas de Salento, Filandia, Armenia y todo el Quindío.
            Confirmación inmediata, sin llamadas.
          </p>

          <form class="mt-10 flex max-w-xl flex-col gap-3 rounded-[1.6rem] border border-line bg-cream p-2 shadow-(--shadow-lift) sm:flex-row" role="search" (submit)="search($event)">
            <label class="sr-only" for="buscar-municipio">Municipio</label>
            <select id="buscar-municipio" class="flex-1 rounded-2xl bg-transparent px-4 py-3 font-semibold text-forest-900 focus:outline-none" (change)="municipality.set($any($event.target).value)">
              <option value="">Todo el Quindío</option>
              @for (m of municipalities; track m) { <option [value]="m">{{ m }}</option> }
            </select>
            <button type="submit" class="btn-primary">Buscar mesa</button>
          </form>

          <dl class="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
            <div><dt class="text-xs text-ink-soft">Municipios</dt><dd class="font-display text-3xl text-forest-900">12</dd></div>
            <div><dt class="text-xs text-ink-soft">Confirmación</dt><dd class="font-display text-3xl text-forest-900">Inmediata</dd></div>
            <div><dt class="text-xs text-ink-soft">Costo</dt><dd class="font-display text-3xl text-forest-900">$0</dd></div>
          </dl>
        </div>

        <!-- Composición en capas: tarjeta "menú" sobre bloque verde -->
        <div class="relative hidden min-h-[30rem] lg:block">
          <figure class="absolute inset-y-6 right-0 left-14 overflow-hidden rounded-[2.5rem] bg-forest-900 shadow-(--shadow-float)">
            <img
              class="h-full w-full object-cover"
              [style.object-position]="hero.focus"
              [src]="hero.src" [srcset]="hero.srcset" sizes="(min-width: 1280px) 560px, 45vw"
              [alt]="hero.alt" width="1600" height="1067" fetchpriority="high" decoding="async"
            />
            <div class="absolute inset-0 bg-gradient-to-t from-forest-900/70 via-transparent to-forest-900/10"></div>
            <figcaption class="absolute right-6 bottom-5 text-right text-xs font-semibold tracking-[0.2em] text-cream/85 uppercase">
              Salento · Palma de cera
            </figcaption>
          </figure>
          <div aria-hidden="true" class="absolute top-0 left-0 w-72 rotate-[-4deg] animate-rise rounded-3xl bg-cream p-7 shadow-(--shadow-float) [animation-delay:150ms]">
            <p class="eyebrow">Esta noche</p>
            <p class="mt-3 font-display text-2xl leading-tight text-forest-900">Trucha al ajillo y patacón con hogao</p>
            <div class="mt-6 flex items-center justify-between text-sm">
              <span class="text-ink-soft">Salento</span>
              <span class="rounded-full bg-forest-50 px-3 py-1 font-semibold text-forest-700">7:30 p. m.</span>
            </div>
          </div>
          <div aria-hidden="true" class="absolute right-8 bottom-0 w-64 rotate-[3deg] animate-rise rounded-3xl bg-terracotta-600 p-6 text-cream shadow-(--shadow-float) [animation-delay:300ms]">
            <p class="text-xs font-bold tracking-[0.28em] uppercase opacity-80">Reserva confirmada</p>
            <p class="mt-2 font-display text-4xl text-cream">QFB-7K2M9P</p>
            <p class="mt-2 text-sm opacity-80">Mesa para 4 · Filandia</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Municipios: franja horizontal tipo índice editorial -->
    <section class="border-y border-line bg-paper-deep/60" aria-labelledby="titulo-municipios">
      <div class="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <h2 id="titulo-municipios" class="text-3xl">Explora por municipio</h2>
        <ul class="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          @for (m of featured(); track m.municipality) {
            <li>
              <a [routerLink]="['/restaurantes']" [queryParams]="{ municipio: m.municipality }"
                class="group flex h-full flex-col justify-between bg-cream p-5 transition hover:bg-forest-900">
                <span class="text-xs font-bold text-terracotta-600 group-hover:text-gold-300">
                  {{ m.restaurants }} {{ m.restaurants === 1 ? 'restaurante' : 'restaurantes' }}
                </span>
                <span class="mt-8 font-display text-2xl text-forest-900 group-hover:text-cream">{{ m.municipality }}</span>
              </a>
            </li>
          }
        </ul>
      </div>
    </section>

    <section class="mx-auto max-w-7xl px-5 py-20 lg:px-8" aria-labelledby="titulo-destacados">
      <div class="flex items-end justify-between gap-6">
        <div>
          <p class="eyebrow">Recién publicados</p>
          <h2 id="titulo-destacados" class="mt-3 text-4xl">Para reservar esta semana</h2>
        </div>
        <a routerLink="/restaurantes" class="hidden text-sm font-bold text-terracotta-700 hover:underline sm:inline">Ver todos →</a>
      </div>
      @if (restaurants().length) {
        <div class="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          @for (r of restaurants(); track r.id) { <qfb-restaurant-card [restaurant]="r" /> }
        </div>
      } @else if (loaded()) {
        <p class="mt-10 rounded-3xl border border-dashed border-line p-10 text-center text-ink-soft">
          Aún no hay restaurantes publicados. ¿Tienes uno?
          <a routerLink="/registro" [queryParams]="{ rol: 'restaurante' }" class="font-semibold text-terracotta-700 underline">Publícalo gratis</a>.
        </p>
      }
    </section>

    <!-- Cómo funciona: tres pasos con numeración grande -->
    <section class="mx-auto max-w-7xl px-5 lg:px-8" aria-labelledby="titulo-pasos">
      <div class="grid gap-10 rounded-[2.5rem] bg-cream p-8 shadow-(--shadow-lift) md:grid-cols-[1fr_2fr] md:p-14">
        <h2 id="titulo-pasos" class="text-4xl">Reservar toma menos que servir un tinto.</h2>
        <ol class="grid gap-8 sm:grid-cols-3">
          @for (step of steps; track step.title; let i = $index) {
            <li>
              <span class="font-display text-6xl text-gold-500">{{ i + 1 }}</span>
              <h3 class="mt-2 text-xl">{{ step.title }}</h3>
              <p class="mt-2 text-sm leading-relaxed text-ink-soft">{{ step.text }}</p>
            </li>
          }
        </ol>
      </div>
    </section>
  `,
})
export class HomePage {
  private readonly api = inject(RestaurantsApi);
  private readonly router = inject(Router);

  protected readonly municipalities = MUNICIPALITIES;
  protected readonly featured = signal<MunicipalityCount[]>([]);
  protected readonly hero = { src: photoSrc('valle-cocora'), srcset: photoSrcSet('valle-cocora'), alt: PHOTOS['valle-cocora'].alt, focus: photoFocus('valle-cocora') };
  protected readonly municipality = signal('');
  protected readonly restaurants = signal<RestaurantSummary[]>([]);
  protected readonly loaded = signal(false);
  protected readonly steps = [
    { title: 'Elige el lugar', text: 'Filtra por municipio y tipo de cocina.' },
    { title: 'Escoge la hora', text: 'Solo ves horarios con mesa realmente libre.' },
    { title: 'Llega y disfruta', text: 'Recibes el código de reserva por correo.' },
  ];

  constructor() {
    this.api
      .municipalities()
      .then((list) => this.featured.set(list.slice(0, FEATURED_LIMIT)))
      .catch(() => undefined);
    this.api
      .search({ page: 1, pageSize: 6 })
      .then((page) => this.restaurants.set(page.items))
      .catch(() => undefined)
      .finally(() => this.loaded.set(true));
  }

  protected search(event: Event): void {
    event.preventDefault();
    const municipio = this.municipality() || undefined;
    void this.router.navigate(['/restaurantes'], { queryParams: { municipio } });
  }
}
