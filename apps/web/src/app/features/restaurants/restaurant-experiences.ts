import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import type { ExperienceView } from '@qfb/contracts';
import { ExperiencesApi } from '../../core/api/experiences.api';
import { ExperienceCard } from '../../shared/ui/experience-card';

/** Próximas experiencias del restaurante. Si no tiene ninguna, la sección no aparece. */
@Component({
  selector: 'qfb-restaurant-experiences',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block empty:hidden' },
  imports: [ExperienceCard],
  template: `
    @if (items().length) {
      <section aria-labelledby="titulo-experiencias">
        <h2 id="titulo-experiencias" class="text-3xl">Próximas experiencias</h2>
        <p class="mt-2 text-sm text-ink-soft">Cupos limitados, se pagan en el lugar</p>
        <div class="mt-6 grid gap-6 sm:grid-cols-2">
          @for (e of items(); track e.id) { <qfb-experience-card [experience]="e" /> }
        </div>
      </section>
    }
  `,
})
export class RestaurantExperiences {
  readonly slug = input.required<string>();
  private readonly api = inject(ExperiencesApi);
  protected readonly items = signal<ExperienceView[]>([]);

  constructor() {
    effect(() => {
      this.api
        .forRestaurant(this.slug())
        .then((list) => this.items.set(list.slice(0, 4)))
        .catch(() => this.items.set([]));
    });
  }
}
