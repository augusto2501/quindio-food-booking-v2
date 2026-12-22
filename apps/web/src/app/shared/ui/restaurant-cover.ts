import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { CoverPhoto, Cuisine } from '@qfb/contracts';
import { PHOTOS, photoSrc, photoSrcSet } from '../photos';

interface CoverPalette {
  bg: string;
  ink: string;
  accent: string;
  motif: 'leaf' | 'bean' | 'flame' | 'wave' | 'sun';
}

/** Cada tipo de cocina tiene su paleta y su motivo: la portada comunica antes de leer. */
const PALETTES: Record<Cuisine, CoverPalette> = {
  'Típica paisa': { bg: '#264536', ink: '#f6f0e6', accent: '#ead199', motif: 'leaf' },
  'Cafetera de autor': { bg: '#3b2418', ink: '#f6f0e6', accent: '#c2643a', motif: 'bean' },
  Parrilla: { bg: '#8a4023', ink: '#fffaf2', accent: '#ead199', motif: 'flame' },
  'Pescados y mariscos': { bg: '#1f4a55', ink: '#f6f0e6', accent: '#ead199', motif: 'wave' },
  Italiana: { bg: '#a9512b', ink: '#fffaf2', accent: '#264536', motif: 'sun' },
  Vegetariana: { bg: '#3f6b55', ink: '#fffaf2', accent: '#ead199', motif: 'leaf' },
  Internacional: { bg: '#16281f', ink: '#ead199', accent: '#c2643a', motif: 'sun' },
  Fusión: { bg: '#5a2d3c', ink: '#f6f0e6', accent: '#ead199', motif: 'wave' },
  'Cafetería y repostería': { bg: '#c9962f', ink: '#231a13', accent: '#fffaf2', motif: 'bean' },
};

@Component({
  selector: 'qfb-restaurant-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block overflow-hidden', '[style.background]': 'palette().bg' },
  template: `
    @if (photoInfo(); as p) {
      <img
        class="h-full w-full object-cover"
        [style.object-position]="p.focus ?? '50% 50%'"
        [src]="src()"
        [srcset]="srcset()"
        [sizes]="sizes()"
        [alt]="decorative() ? '' : p.alt"
        [width]="p.width"
        [height]="p.height"
        [attr.loading]="priority() ? 'eager' : 'lazy'"
        [attr.fetchpriority]="priority() ? 'high' : null"
        decoding="async"
      />
    } @else {
    <svg aria-hidden="true" viewBox="0 0 400 260" class="h-full w-full" preserveAspectRatio="xMinYMid slice">
      @switch (palette().motif) {
        @case ('leaf') {
          <g [attr.stroke]="palette().accent" fill="none" stroke-width="2" opacity=".55">
            <path d="M300 250 C 300 160 330 90 380 40" /><path d="M318 180 c 30 -12 50 -30 58 -58" />
            <path d="M310 210 c -34 -6 -58 -26 -70 -54" /><path d="M335 120 c 24 -2 40 -14 48 -32" />
          </g>
        }
        @case ('bean') {
          <g [attr.fill]="palette().accent" opacity=".5">
            <ellipse cx="320" cy="70" rx="34" ry="48" transform="rotate(28 320 70)" />
            <ellipse cx="360" cy="170" rx="26" ry="38" transform="rotate(-18 360 170)" />
          </g>
          <g [attr.stroke]="palette().bg" stroke-width="4" fill="none">
            <path d="M306 34 q 26 36 28 74" /><path d="M352 136 q 16 32 14 66" />
          </g>
        }
        @case ('flame') {
          <path d="M330 250 c -60 -40 -40 -110 0 -150 c 6 40 34 50 34 90 c 14 -14 16 -34 12 -50 c 30 40 20 90 -46 110z"
            [attr.fill]="palette().accent" opacity=".5" />
        }
        @case ('wave') {
          <g [attr.stroke]="palette().accent" fill="none" stroke-width="3" opacity=".5">
            <path d="M200 200 q 25 -22 50 0 t 50 0 t 50 0 t 50 0" /><path d="M200 225 q 25 -22 50 0 t 50 0 t 50 0 t 50 0" />
            <path d="M200 175 q 25 -22 50 0 t 50 0 t 50 0 t 50 0" />
          </g>
        }
        @default {
          <circle cx="330" cy="80" r="56" [attr.fill]="palette().accent" opacity=".45" />
          <circle cx="330" cy="80" r="80" [attr.stroke]="palette().accent" fill="none" stroke-width="2" opacity=".35" />
        }
      }
      @if (showText()) {
      <text x="28" y="222" [attr.fill]="palette().ink" font-family="Fraunces Variable, Georgia, serif"
        font-size="150" font-weight="600" opacity=".95">{{ initial() }}</text>
      <text x="32" y="44" [attr.fill]="palette().ink" font-family="Manrope Variable, sans-serif" font-size="13"
        letter-spacing="4" opacity=".75">{{ municipality().toUpperCase() }}</text>
      }
    </svg>
    }
  `,
})
export class RestaurantCover {
  readonly name = input.required<string>();
  readonly cuisine = input.required<Cuisine>();
  readonly municipality = input.required<string>();
  /** En la cabecera de la ficha el título ya dice nombre y municipio: solo el motivo. */
  readonly showText = input(true);
  /** Foto curada elegida por el restaurante; sin foto se dibuja la portada ilustrada. */
  readonly photo = input<CoverPhoto | null>(null);
  /** Solo la imagen principal visible al cargar (LCP) se pide con prioridad. */
  readonly priority = input(false);
  /** Dentro de un enlace que ya nombra el restaurante, la foto es decorativa (alt vacío). */
  readonly decorative = input(false);
  readonly sizes = input('(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw');

  protected readonly photoInfo = computed(() => {
    const key = this.photo();
    return key ? PHOTOS[key] : null;
  });
  protected readonly src = computed(() => photoSrc(this.photo()!));
  protected readonly srcset = computed(() => photoSrcSet(this.photo()!));

  protected readonly palette = computed(() => PALETTES[this.cuisine()]);
  protected readonly initial = computed(() => this.name().trim().charAt(0).toUpperCase());
}
