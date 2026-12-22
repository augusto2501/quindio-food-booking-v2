import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RestaurantSummary } from '@qfb/contracts';
import { priceRange, priceSymbols } from '../format';
import { RestaurantCover } from './restaurant-cover';

@Component({
  selector: 'qfb-restaurant-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RestaurantCover],
  template: `
    <a
      [routerLink]="['/restaurantes', restaurant().slug]"
      class="group card block overflow-hidden transition duration-500 ease-(--ease-out-expo) hover:-translate-y-1 hover:shadow-(--shadow-float)"
    >
      <qfb-restaurant-cover
        class="aspect-[16/10] transition duration-700 ease-(--ease-out-expo) group-hover:scale-[1.03]"
        [name]="restaurant().name"
        [cuisine]="restaurant().cuisine"
        [municipality]="restaurant().municipality"
        [photo]="restaurant().coverPhoto"
        [decorative]="true"
      />
      <div class="space-y-2 p-5">
        <p class="eyebrow">{{ restaurant().cuisine }}</p>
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
}
