import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ExperienceView } from '@qfb/contracts';
import { dateParts, formatCop, formatDuration } from '../format';
import { asPhotoKey, photoFocus, photoSrcSet, photoSrc } from '../photos';

/** Tarjeta tipo boleto: la fecha como sello sobre la foto, cupos y precio abajo. */
@Component({
  selector: 'qfb-experience-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <a [routerLink]="['/experiencias', experience().id]"
      class="group card flex h-full flex-col overflow-hidden transition duration-300 ease-(--ease-out) hover:-translate-y-0.5 active:scale-[0.99] hover:shadow-(--shadow-float)">
      <div class="relative aspect-[16/10] overflow-hidden bg-forest-900">
        @if (photo(); as key) {
          <img class="size-full object-cover transition duration-300 ease-(--ease-out) group-hover:scale-[1.03]"
            [src]="src(key)" [srcset]="srcset(key)" sizes="(min-width: 1024px) 30vw, 90vw" [style.object-position]="focus(key)"
            alt="" width="720" height="450" loading="lazy" decoding="async" />
        }
        <div class="absolute inset-0 bg-gradient-to-t from-forest-900/70 via-transparent to-transparent"></div>
        <div class="absolute top-4 left-4 rounded-2xl bg-cream px-3 py-2 text-center shadow-(--shadow-lift)">
          <span class="block text-[0.6rem] font-bold tracking-[0.2em] text-terracotta-600 uppercase">{{ when().month }}</span>
          <span class="block font-display text-3xl leading-none text-forest-900">{{ when().day }}</span>
          <span class="block text-[0.65rem] text-ink-soft first-letter:uppercase">{{ when().weekday }}</span>
        </div>
        <span class="absolute bottom-4 left-4 chip !bg-cream/90 !text-forest-900">{{ experience().kind }}</span>
      </div>
      <div class="flex flex-1 flex-col p-5">
        <h3 class="text-2xl leading-tight group-hover:text-terracotta-700">{{ experience().title }}</h3>
        <p class="mt-1 text-sm text-ink-soft">{{ experience().host.name }} · {{ experience().host.municipality }}</p>
        <p class="mt-1 text-sm text-ink-soft">{{ when().time }} · {{ duration(experience().durationMinutes) }}</p>
        <div class="mt-auto flex items-end justify-between gap-3 pt-5">
          <p>
            <span class="block font-display text-2xl text-forest-900">{{ price() }}</span>
            <span class="text-xs text-ink-soft">{{ experience().priceCop === 0 ? 'entrada libre con inscripción' : 'por persona' }}</span>
          </p>
          <span class="rounded-full px-3 py-1 text-xs font-bold"
            [class]="seatsTone()">{{ seatsLabel() }}</span>
        </div>
      </div>
    </a>
  `,
})
export class ExperienceCard {
  readonly experience = input.required<ExperienceView>();

  protected readonly when = computed(() => dateParts(this.experience().startsAt));
  protected readonly photo = computed(() => asPhotoKey(this.experience().photo));
  protected readonly price = computed(() => (this.experience().priceCop === 0 ? 'Gratis' : formatCop(this.experience().priceCop)));
  protected readonly seatsLabel = computed(() => {
    const left = this.experience().seatsLeft;
    if (left === 0) return 'Agotada';
    return left <= 3 ? `¡Últimos ${left}!` : `${left} cupos`;
  });
  /** Color con significado: agotada (neutro), últimos cupos (urgencia), disponible (calma). */
  protected readonly seatsTone = computed(() => {
    const left = this.experience().seatsLeft;
    if (left === 0) return 'bg-paper-deep text-ink-soft';
    return left <= 3 ? 'bg-terracotta-50 text-terracotta-700' : 'bg-forest-50 text-forest-700';
  });
  protected readonly duration = formatDuration;
  protected readonly src = photoSrc;
  protected readonly srcset = photoSrcSet;
  protected readonly focus = photoFocus;
}
