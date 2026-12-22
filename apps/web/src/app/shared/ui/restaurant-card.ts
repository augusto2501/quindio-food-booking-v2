import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RestaurantSummary } from '@qfb/contracts';
import { priceRange, priceSymbols } from '../format';
import { RestaurantCover } from './restaurant-cover';
import { Stars } from './stars';

@Component({
  selector: 'qfb-restaurant-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RestaurantCover, Stars],
  template: `
    <a
      [routerLink]="['/restaurantes', restaurant().slug]"
      class="group card block overflow-hidden transition duration-300 ease-(--ease-out) hover:-translate-y-0.5 active:scale-[0.99] hover:shadow-(--shadow-float)"
    >
      <qfb-restaurant-cover
        class="aspect-[16/10] transition duration-300 ease-(--ease-out) group-hover:scale-[1.03]"
        [name]="restaurant().name"
        [cuisine]="restaurant().cuisine"
        [municipality]="restaurant().municipality"
        [photo]="restaurant().coverPhoto"
        [decorative]="true"
      />
      <div class="space-y-2 p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="text-sm font-semibold text-ink-soft">{{ restaurant().cuisine }}</p>
          @if (restaurant().rating; as rating) {
            <span class="flex items-center gap-1.5 text-sm">
              <qfb-stars [value]="rating.average" [size]="14" />
              <strong class="text-forest-900">{{ decimal(rating.average) }}</strong>
              <span class="text-ink-soft">({{ rating.count }})</span>
            </span>
          } @else {
            <span class="text-xs font-semibold text-ink-soft">Nuevo</span>
          }
        </div>
        <h3 class="text-2xl leading-tight group-hover:text-terracotta-700">{{ restaurant().name }}</h3>
        <div class="flex items-center justify-between pt-1 text-sm text-ink-soft">
          <span>{{ restaurant().municipality }}, Quindío</span>
          <span class="font-semibold tracking-widest text-forest-700" [attr.aria-label]="range(restaurant().priceLevel)" [attr.title]="range(restaurant().priceLevel)">
            {{ price(restaurant().priceLevel) }}<span class="text-line">{{ price(4 - restaurant().priceLevel) }}</span>
          </span>
        </div>
      </div>
    </a>
  `,
})
export class RestaurantCard {
  readonly restaurant = input.required<RestaurantSummary>();
  protected readonly price = priceSymbols;
  protected readonly range = priceRange;
  protected readonly decimal = (n: number) => n.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
