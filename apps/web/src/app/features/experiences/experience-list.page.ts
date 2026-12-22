import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EXPERIENCE_KINDS, MUNICIPALITIES, type ExperienceKind, type ExperienceView, type Municipality } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ExperiencesApi } from '../../core/api/experiences.api';
import { ExperienceCard } from '../../shared/ui/experience-card';
import { Spinner } from '../../shared/ui/spinner';
import { optionsOf, Select } from '../../shared/ui/select';

const oneOf = <T extends string>(list: readonly T[], value: string | undefined): T | undefined =>
  list.includes(value as T) ? (value as T) : undefined;

@Component({
  selector: 'qfb-experience-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ExperienceCard, Spinner, Select],
  template: `
    <section class="relative overflow-hidden border-b border-line bg-forest-900 text-cream">
      <div class="mx-auto grid max-w-7xl gap-8 px-5 py-16 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:px-8">
        <div>
          <p class="text-xs font-bold tracking-[0.3em] text-gold-300 uppercase">Cupos limitados</p>
          <h1 class="mt-4 text-5xl leading-[1.02] text-cream md:text-6xl">Experiencias para vivir<br /><em class="text-gold-300">el Quindío</em> despacio.</h1>
        </div>
        <p class="max-w-md text-lg leading-relaxed text-cream/80">
          Catas en finca, cenas maridadas, clases de cocina y noches de música. Lo organizan los propios restaurantes; tú solo reservas tu cupo.
        </p>
      </div>
    </section>

    <section class="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <div class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div class="flex flex-wrap gap-2" role="group" aria-label="Tipo de experiencia">
          <button type="button" class="rounded-full border px-4 py-2 text-sm font-semibold transition"
            [class]="!kind() ? 'border-forest-900 bg-forest-900 text-cream' : 'border-line bg-cream text-forest-900 hover:border-forest-500'"
            [attr.aria-pressed]="!kind()" (click)="navigate({ tipo: null })">Todas</button>
          @for (k of kinds; track k) {
            <button type="button" class="rounded-full border px-4 py-2 text-sm font-semibold transition"
              [class]="kind() === k ? 'border-forest-900 bg-forest-900 text-cream' : 'border-line bg-cream text-forest-900 hover:border-forest-500'"
              [attr.aria-pressed]="kind() === k" (click)="navigate({ tipo: k })">{{ k }}</button>
          }
        </div>
        <div class="w-full lg:w-64">
          <label class="field-label" for="exp-municipio">Municipio</label>
          <qfb-select inputId="exp-municipio" placeholder="Todo el Quindío" [options]="municipalityOptions" [value]="municipality() ?? ''" (valueChange)="navigate({ municipio: $event || null })" />
        </div>
      </div>

      <div class="mt-10" aria-live="polite">
        @if (loading()) {
          <qfb-spinner label="Buscando experiencias…" />
        } @else if (error()) {
          <p class="rounded-2xl bg-terracotta-50 p-6 text-terracotta-700" role="alert">{{ error() }}</p>
        } @else if (items().length) {
          <p class="text-sm text-ink-soft">{{ items().length }} {{ items().length === 1 ? 'experiencia próxima' : 'experiencias próximas' }}</p>
          <div class="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            @for (e of items(); track e.id) { <qfb-experience-card [experience]="e" /> }
          </div>
        } @else {
          <div class="rounded-3xl border border-dashed border-line p-12 text-center">
            <p class="font-display text-2xl text-forest-900">No hay experiencias próximas con esos filtros.</p>
            <button type="button" class="btn-ghost mt-6" (click)="navigate({ tipo: null, municipio: null })">Ver todas</button>
          </div>
        }
      </div>
    </section>
  `,
})
export class ExperienceListPage {
  private readonly api = inject(ExperiencesApi);
  private readonly router = inject(Router);

  readonly tipo = input<string>();
  readonly municipio = input<string>();

  protected readonly kinds = EXPERIENCE_KINDS;
  protected readonly municipalities = MUNICIPALITIES;
  protected readonly municipalityOptions = optionsOf(MUNICIPALITIES);
  protected readonly kind = computed<ExperienceKind | undefined>(() => oneOf(EXPERIENCE_KINDS, this.tipo()));
  protected readonly municipality = computed<Municipality | undefined>(() => oneOf(MUNICIPALITIES, this.municipio()));
  protected readonly items = signal<ExperienceView[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  private requestId = 0;

  constructor() {
    effect(() => void this.load(this.kind(), this.municipality()));
  }

  private async load(kind: ExperienceKind | undefined, municipality: Municipality | undefined): Promise<void> {
    const id = ++this.requestId;
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await this.api.list({ kind, municipality });
      if (id === this.requestId) this.items.set(list);
    } catch (e) {
      if (id === this.requestId) this.error.set(toApiError(e).message);
    } finally {
      if (id === this.requestId) this.loading.set(false);
    }
  }

  protected navigate(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge' });
  }
}
