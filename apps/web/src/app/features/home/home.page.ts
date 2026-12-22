import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MUNICIPALITIES, type ExperienceView, type MunicipalityCount, type RestaurantSummary } from '@qfb/contracts';
import { ExperiencesApi } from '../../core/api/experiences.api';
import { RestaurantsApi } from '../../core/api/restaurants.api';
import { PHOTOS, photoFocus, photoSrc, photoSrcSet, type PhotoKey } from '../../shared/photos';
import { ExperienceCard } from '../../shared/ui/experience-card';
import { Icon } from '../../shared/ui/icon';
import { RestaurantCard } from '../../shared/ui/restaurant-card';
import { optionsOf, Select } from '../../shared/ui/select';
import { HOME_MOTION } from './home.motion';

const photo = (key: PhotoKey) => ({ src: photoSrc(key), srcset: photoSrcSet(key), alt: PHOTOS[key].alt, focus: photoFocus(key) });

/**
 * Portada en cinco actos (ver DESIGN.md): valle en capas → municipios →
 * experiencias (el pico, con una apertura tipo cortina) → mejor calificados →
 * cómo funciona con el titular fijo. El movimiento depende del scroll y vive
 * en CSS (`animation-timeline`), así corre en el compositor; sin soporte o con
 * movimiento reducido, la composición estática queda completa.
 */
@Component({
  selector: 'qfb-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RestaurantCard, ExperienceCard, Select, Icon],
  styles: HOME_MOTION,
  template: `
    <!-- Acto 1: el valle en capas. Fondo, marco y tiquete se mueven a ritmos distintos; el texto va a 1×. -->
    <section class="hero relative isolate overflow-hidden bg-forest-900" aria-labelledby="titulo-portada">
      <div class="plane-back absolute inset-0 -z-20">
        <img class="size-full object-cover" [src]="valley.src" [srcset]="valley.srcset" sizes="100vw" [style.object-position]="valley.focus"
          [alt]="valley.alt" width="1600" height="1067" fetchpriority="high" decoding="async" />
      </div>
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgb(15_30_24/0.92)_0%,rgb(15_30_24/0.72)_42%,rgb(15_30_24/0.15)_75%)]"></div>
      <div class="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-paper to-transparent"></div>

      <div class="mx-auto grid min-h-[min(56rem,94svh)] max-w-7xl items-center gap-12 px-5 pt-16 pb-32 lg:pt-20 lg:grid-cols-[1.1fr_1fr] lg:px-8">
        <div class="animate-rise">
          <h1 id="titulo-portada" class="max-w-2xl text-[clamp(2.9rem,1.3rem+5.4vw,5.75rem)] leading-[0.95] font-semibold !text-cream">
            Tu mesa entre montañas y cafetales.
          </h1>
          <p class="mt-6 max-w-lg text-lg leading-relaxed text-cream/85">
            Reserva en fondas, cafés de autor y cocinas de todo el Quindío. Ves solo las horas con mesa libre y la confirmación llega al instante.
          </p>

          <form class="mt-9 flex max-w-xl flex-col gap-2 rounded-[1.6rem] bg-cream p-2 shadow-(--shadow-float) sm:flex-row" role="search" (submit)="search($event)">
            <label class="sr-only" for="buscar-municipio">Municipio</label>
            <qfb-select class="flex-1" inputId="buscar-municipio" variant="bare" placeholder="Todo el Quindío" [options]="municipalityOptions" [value]="municipality()" (valueChange)="municipality.set($event)" />
            <button type="submit" class="btn-primary">Buscar mesa</button>
          </form>
          @if (totals(); as t) {
            <p class="mt-4 text-sm text-cream/75">{{ t.restaurants }} restaurantes en {{ t.municipalities }} municipios. Reservar no cuesta nada.</p>
          }
        </div>

        <!-- Marco (plano medio) y tiquete (plano frontal): objetos que se tapan entre sí. -->
        <div class="relative hidden h-[34rem] lg:block" aria-hidden="true">
          <figure class="plane-mid absolute top-4 right-0 w-[78%] overflow-hidden rounded-[2rem] border-[10px] border-cream bg-cream shadow-(--shadow-float)">
            <img class="aspect-[4/5] w-full object-cover" [src]="dish.src" [srcset]="dish.srcset" sizes="420px" [style.object-position]="dish.focus" alt="" width="720" height="900" decoding="async" />
            <figcaption class="px-2 pt-3 pb-1 font-display text-lg text-forest-900">Trucha de Salento, al almendrado</figcaption>
          </figure>
          <div class="plane-front ticket absolute bottom-6 left-0 w-72 rounded-3xl bg-cream p-6 shadow-(--shadow-float)">
            <div class="flex items-center justify-between text-sm">
              <span class="font-semibold text-forest-900">Reserva confirmada</span>
              <span class="grid size-7 place-items-center rounded-full bg-forest-900 text-gold-300"><qfb-icon name="check" [size]="14" /></span>
            </div>
            <p class="mt-4 font-display text-4xl tracking-tight text-forest-900">QFB-7K2M9P</p>
            <p class="mt-1 text-sm text-ink-soft">Mesa para 4 · sábado, 7:30 p. m.</p>
            <div class="mt-5 border-t border-dashed border-line pt-4 text-sm text-ink-soft">Fonda La Cosecha, Filandia</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Acto 2: índice tipográfico de municipios con datos reales. -->
    @if (municipalitiesWithPlaces().length) {
      <section class="mx-auto max-w-7xl px-5 pt-10 pb-24 lg:px-8" aria-labelledby="titulo-municipios">
        <div class="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 id="titulo-municipios" class="text-4xl">¿Dónde quieres comer?</h2>
            <p class="mt-4 max-w-sm leading-relaxed text-ink-soft">Del valle de Cocora a las calles de colores de Filandia. Elige un municipio y mira quién tiene mesa.</p>
          </div>
          <ul class="divide-y divide-line border-y border-line">
            @for (m of municipalitiesWithPlaces(); track m.municipality) {
              <li>
                <a [routerLink]="['/restaurantes']" [queryParams]="{ municipio: m.municipality }"
                  class="group flex items-baseline justify-between gap-6 px-2 py-5 transition-colors duration-200 hover:bg-cream">
                  <span class="font-display text-[clamp(1.8rem,1.2rem+1.8vw,2.8rem)] leading-none text-forest-900">{{ m.municipality }}</span>
                  <span class="flex items-center gap-3 text-sm text-ink-soft">
                    {{ m.restaurants }} {{ m.restaurants === 1 ? 'restaurante' : 'restaurantes' }}
                    <qfb-icon name="arrow-right" class="text-gold-700 transition-transform duration-200 ease-(--ease-out) group-hover:translate-x-1" />
                  </span>
                </a>
              </li>
            }
          </ul>
        </div>
      </section>
    }

    <!-- Acto 3 (pico): la finca se abre como una cortina y aparecen las experiencias de la semana. -->
    @if (experiences().length) {
      <section class="relative pb-24" aria-labelledby="titulo-experiencias-portada">
        <div class="reveal relative mx-auto h-[min(38rem,80svh)] max-w-[100rem] overflow-hidden bg-forest-900 lg:rounded-[2.5rem]">
          <img class="size-full object-cover" [src]="farm.src" [srcset]="farm.srcset" sizes="100vw" [style.object-position]="farm.focus" [alt]="farm.alt" width="1600" height="1067" loading="lazy" decoding="async" />
          <div class="absolute inset-0 bg-gradient-to-t from-forest-900/90 via-forest-900/30 to-transparent"></div>
          <div class="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-5 pb-36 lg:px-8">
            <h2 id="titulo-experiencias-portada" class="max-w-2xl text-[clamp(2.4rem,1.4rem+3vw,4rem)] leading-[1.02] !text-cream">Esta semana en las fincas y cocinas del Quindío</h2>
            <p class="mt-4 max-w-lg text-lg text-cream/85">Catas, cenas maridadas y clases con pocos cupos. Las organizan los propios restaurantes.</p>
          </div>
        </div>
        <div class="relative mx-auto -mt-28 max-w-7xl px-5 lg:px-8">
          <div class="grid gap-6 md:grid-cols-3">
            @for (e of experiences(); track e.id) { <qfb-experience-card [experience]="e" /> }
          </div>
          <a routerLink="/experiencias" class="mt-8 inline-flex items-center gap-2 font-semibold text-forest-900 underline decoration-gold-500 decoration-2 underline-offset-[0.3em] hover:text-terracotta-700">
            Ver todas las experiencias <qfb-icon name="arrow-right" />
          </a>
        </div>
      </section>
    }

    <!-- Acto 4: mejor calificados, con calificaciones reales. -->
    <section class="mx-auto max-w-7xl px-5 pb-24 lg:px-8" aria-labelledby="titulo-destacados">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 id="titulo-destacados" class="text-4xl">Los mejor calificados</h2>
          <p class="mt-3 text-ink-soft">Según las reseñas de quienes ya fueron con reserva.</p>
        </div>
        <a routerLink="/restaurantes" [queryParams]="{ orden: 'calificacion' }" class="inline-flex items-center gap-2 text-sm font-semibold text-forest-900 hover:text-terracotta-700">
          Ver todos <qfb-icon name="arrow-right" />
        </a>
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

    <!-- Acto 5: el titular queda fijo mientras pasan los pasos. -->
    <section class="bg-forest-900 text-cream" aria-labelledby="titulo-pasos">
      <div class="mx-auto grid max-w-7xl gap-12 px-5 py-24 lg:grid-cols-[1fr_1.2fr] lg:px-8">
        <div class="lg:sticky lg:top-28 lg:self-start">
          <h2 id="titulo-pasos" class="text-[clamp(2.2rem,1.4rem+2.4vw,3.5rem)] leading-[1.05] !text-cream">Reservar toma menos que servir un tinto.</h2>
          <a routerLink="/restaurantes" class="btn-primary mt-8">Buscar mesa</a>
        </div>
        <ol class="space-y-6">
          @for (step of steps; track step.title; let i = $index) {
            <li class="step grid grid-cols-[3.5rem_1fr] gap-5 rounded-3xl border border-cream/10 bg-cream/[0.04] p-7">
              <span class="font-display text-5xl leading-none text-gold-300">{{ i + 1 }}</span>
              <div>
                <h3 class="text-2xl !text-cream">{{ step.title }}</h3>
                <p class="mt-2 leading-relaxed text-cream/75">{{ step.text }}</p>
              </div>
            </li>
          }
        </ol>
      </div>
    </section>
  `,
})
export class HomePage {
  private readonly api = inject(RestaurantsApi);
  private readonly experiencesApi = inject(ExperiencesApi);
  private readonly router = inject(Router);

  protected readonly municipalityOptions = optionsOf(MUNICIPALITIES);
  protected readonly valley = photo('valle-cocora');
  protected readonly dish = photo('trucha-almendras');
  protected readonly farm = photo('finca-cafetera');
  protected readonly municipality = signal('');
  protected readonly counts = signal<MunicipalityCount[]>([]);
  protected readonly restaurants = signal<RestaurantSummary[]>([]);
  protected readonly experiences = signal<ExperienceView[]>([]);
  protected readonly loaded = signal(false);
  protected readonly steps = [
    { title: 'Elige el lugar', text: 'Filtra por municipio, tipo de cocina o calificación.' },
    { title: 'Escoge la hora', text: 'Solo ves horarios con una mesa realmente libre para tu grupo.' },
    { title: 'Llega y disfruta', text: 'El código de la reserva te llega por correo. Puedes cancelar gratis hasta 2 horas antes.' },
  ];

  protected readonly municipalitiesWithPlaces = computed(() => this.counts().filter((m) => m.restaurants > 0));
  protected readonly totals = computed(() => {
    const places = this.municipalitiesWithPlaces();
    if (!places.length) return null;
    return { restaurants: places.reduce((sum, m) => sum + m.restaurants, 0), municipalities: places.length };
  });

  constructor() {
    this.api.municipalities().then((list) => this.counts.set(list)).catch(() => undefined);
    this.experiencesApi.list().then((list) => this.experiences.set(list.slice(0, 3))).catch(() => undefined);
    this.api
      .search({ page: 1, pageSize: 6, sort: 'rating' })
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
