import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import {
  EXPERIENCE_KINDS,
  EXPERIENCE_PHOTOS,
  EXPERIENCE_RULES,
  experienceSchema,
  type ExperienceAttendee,
  type ExperienceInput,
  type ExperienceView,
} from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ExperiencesApi } from '../../core/api/experiences.api';
import { ToastService } from '../../core/ui/toast.service';
import { formatCop, formatDateTime, localDate } from '../../shared/format';
import { asPhotoKey, PHOTOS } from '../../shared/photos';
import { createFormErrors } from '../../shared/zod-form';
import { optionsOf, Select, type SelectOption } from '../../shared/ui/select';

const STATUS_LABEL: Record<ExperienceView['status'], string> = { DRAFT: 'Borrador', PUBLISHED: 'Publicada', CANCELLED: 'Cancelada' };
const STATUS_TONE: Record<ExperienceView['status'], string> = {
  DRAFT: 'bg-paper-deep text-ink-soft',
  PUBLISHED: 'bg-forest-50 text-forest-700',
  CANCELLED: 'bg-terracotta-50 text-terracotta-700',
};

interface Draft {
  title: string;
  kind: string;
  description: string;
  date: string;
  time: string;
  durationMinutes: number;
  capacity: number;
  priceCop: number;
  photo: string;
}

const EMPTY: Draft = {
  title: '',
  kind: EXPERIENCE_KINDS[0],
  description: '',
  date: '',
  time: '19:00',
  durationMinutes: 120,
  capacity: 12,
  priceCop: 0,
  photo: EXPERIENCE_PHOTOS[0],
};

/** "2026-12-20" + "19:00" → ISO con el desfase de Colombia (sin horario de verano). */
const toIso = (date: string, time: string) => (date && time ? `${date}T${time}:00-05:00` : '');

/** Experiencias del restaurante: crear y editar en borrador, publicar, cancelar y ver inscritos. */
@Component({
  selector: 'qfb-experiences-manager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Select],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="text-2xl">Experiencias y eventos</h2>
        <p class="mt-1 text-sm text-ink-soft">Catas, cenas maridadas, clases o música en vivo con cupos limitados. Se cobran en el lugar.</p>
      </div>
      @if (!editing()) { <button type="button" class="btn-primary" (click)="startNew()">Nueva experiencia</button> }
    </div>

    @if (editing()) {
      <form class="card mt-6 grid gap-5 p-6 md:grid-cols-2" novalidate (submit)="save($event)">
        <h3 class="text-xl md:col-span-2">{{ editing() === 'new' ? 'Nueva experiencia' : 'Editar experiencia' }}</h3>
        <div class="md:col-span-2">
          <label class="field-label" for="exp-titulo">Título</label>
          <input id="exp-titulo" class="field-input" maxlength="80" [value]="draft().title" (input)="patch({ title: $any($event.target).value })" [attr.aria-invalid]="!!form.errors()['title']" />
          @if (form.errors()['title']) { <p class="field-error" role="alert">{{ form.errors()['title'] }}</p> }
        </div>
        <div>
          <label class="field-label" for="exp-tipo">Tipo</label>
          <qfb-select inputId="exp-tipo" [options]="kindOptions" [value]="draft().kind" (valueChange)="patch({ kind: $event })" />
        </div>
        <div>
          <label class="field-label" for="exp-foto">Foto</label>
          <qfb-select inputId="exp-foto" [options]="photoOptions" [value]="draft().photo" (valueChange)="patch({ photo: $event })" />
        </div>
        <div class="md:col-span-2">
          <label class="field-label" for="exp-desc">Descripción</label>
          <textarea id="exp-desc" class="field-input" rows="4" maxlength="1500" [value]="draft().description" (input)="patch({ description: $any($event.target).value })" [attr.aria-invalid]="!!form.errors()['description']"></textarea>
          @if (form.errors()['description']) { <p class="field-error" role="alert">{{ form.errors()['description'] }}</p> }
        </div>
        <div>
          <label class="field-label" for="exp-fecha">Fecha</label>
          <input id="exp-fecha" type="date" class="field-input" [min]="today" [value]="draft().date" (input)="patch({ date: $any($event.target).value })" [attr.aria-invalid]="!!form.errors()['startsAt']" />
          @if (form.errors()['startsAt']) { <p class="field-error" role="alert">{{ form.errors()['startsAt'] }}</p> }
        </div>
        <div>
          <label class="field-label" for="exp-hora">Hora de inicio</label>
          <input id="exp-hora" type="time" step="900" class="field-input" [value]="draft().time" (input)="patch({ time: $any($event.target).value })" />
        </div>
        <div>
          <label class="field-label" for="exp-duracion">Duración (minutos)</label>
          <input id="exp-duracion" type="number" class="field-input" step="15" [min]="rules.durationMin" [max]="rules.durationMax" [value]="draft().durationMinutes" (input)="patch({ durationMinutes: +$any($event.target).value })" />
          @if (form.errors()['durationMinutes']) { <p class="field-error" role="alert">{{ form.errors()['durationMinutes'] }}</p> }
        </div>
        <div>
          <label class="field-label" for="exp-cupos">Cupos</label>
          <input id="exp-cupos" type="number" class="field-input" [min]="rules.capacityMin" [max]="rules.capacityMax" [value]="draft().capacity" (input)="patch({ capacity: +$any($event.target).value })" />
          @if (form.errors()['capacity']) { <p class="field-error" role="alert">{{ form.errors()['capacity'] }}</p> }
        </div>
        <div>
          <label class="field-label" for="exp-precio">Precio por persona (COP, 0 = gratis)</label>
          <input id="exp-precio" type="number" class="field-input" step="1000" min="0" [max]="rules.priceMaxCop" [value]="draft().priceCop" (input)="patch({ priceCop: +$any($event.target).value })" />
          @if (form.errors()['priceCop']) { <p class="field-error" role="alert">{{ form.errors()['priceCop'] }}</p> }
        </div>
        <div class="flex flex-wrap gap-3 md:col-span-2">
          <button type="submit" class="btn-forest" [disabled]="busy()">{{ busy() ? 'Guardando…' : 'Guardar borrador' }}</button>
          <button type="button" class="btn-ghost" (click)="editing.set(null)">Cancelar</button>
        </div>
      </form>
    }

    <ul class="mt-6 space-y-4">
      @for (e of items(); track e.id) {
        <li class="card p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full px-2.5 py-0.5 text-xs font-bold" [class]="tone[e.status]">{{ label[e.status] }}</span>
                <span class="text-xs text-ink-soft">{{ e.kind }}</span>
              </div>
              <p class="mt-1 font-display text-xl text-forest-900">{{ e.title }}</p>
              <p class="text-sm text-ink-soft first-letter:uppercase">{{ when(e.startsAt) }} · {{ e.priceCop === 0 ? 'gratis' : cop(e.priceCop) }}</p>
            </div>
            <div class="text-right">
              <p class="font-display text-2xl text-forest-900">{{ e.capacity - e.seatsLeft }}<span class="text-base text-ink-soft">/{{ e.capacity }}</span></p>
              <p class="text-xs text-ink-soft">inscritos</p>
            </div>
          </div>
          <div class="mt-4 h-1.5 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
            <span class="block h-full rounded-full bg-forest-500" [style.width.%]="((e.capacity - e.seatsLeft) / e.capacity) * 100"></span>
          </div>
          <div class="mt-4 flex flex-wrap gap-2">
            @if (e.status === 'DRAFT') {
              <button type="button" class="btn-forest !px-4 !py-2" [disabled]="busy()" (click)="publish(e)">Publicar</button>
              <button type="button" class="btn-ghost !px-4 !py-2" (click)="startEdit(e)">Editar</button>
            }
            @if (e.status !== 'CANCELLED') {
              @if (confirmCancel() === e.id) {
                <button type="button" class="btn-danger !px-4 !py-2" [disabled]="busy()" (click)="cancel(e)">Sí, cancelar y avisar a los inscritos</button>
                <button type="button" class="btn-ghost !px-4 !py-2" (click)="confirmCancel.set(null)">Volver</button>
              } @else {
                <button type="button" class="btn-ghost !px-4 !py-2" (click)="confirmCancel.set(e.id)">Cancelar</button>
              }
            }
            @if (e.capacity - e.seatsLeft > 0) {
              <button type="button" class="btn-ghost !px-4 !py-2" [attr.aria-expanded]="attendeesOf() === e.id" (click)="toggleAttendees(e)">
                {{ attendeesOf() === e.id ? 'Ocultar inscritos' : 'Ver inscritos' }}
              </button>
            }
          </div>
          @if (attendeesOf() === e.id) {
            <table class="mt-4 w-full text-left text-sm">
              <thead class="text-ink-soft"><tr><th class="py-1.5 font-semibold">Código</th><th class="py-1.5 font-semibold">Nombre</th><th class="py-1.5 text-right font-semibold">Cupos</th></tr></thead>
              <tbody class="divide-y divide-line">
                @for (a of attendees(); track a.code) {
                  <tr><td class="py-1.5 font-mono text-xs">{{ a.code }}</td><td class="py-1.5">{{ a.name }}</td><td class="py-1.5 text-right tabular-nums">{{ a.seats }}</td></tr>
                }
              </tbody>
            </table>
          }
        </li>
      } @empty {
        @if (!editing()) {
          <li class="rounded-3xl border border-dashed border-line p-8 text-center text-ink-soft">Todavía no has creado experiencias.</li>
        }
      }
    </ul>
  `,
})
export class ExperiencesManager {
  readonly restaurantId = input.required<string>();

  private readonly api = inject(ExperiencesApi);
  private readonly toasts = inject(ToastService);
  protected readonly items = signal<ExperienceView[]>([]);
  protected readonly editing = signal<'new' | string | null>(null);
  protected readonly draft = signal<Draft>(EMPTY);
  protected readonly busy = signal(false);
  protected readonly confirmCancel = signal<string | null>(null);
  protected readonly attendeesOf = signal<string | null>(null);
  protected readonly attendees = signal<ExperienceAttendee[]>([]);
  protected readonly form = createFormErrors();

  protected readonly kinds = EXPERIENCE_KINDS;
  protected readonly photos = EXPERIENCE_PHOTOS;
  protected readonly kindOptions = optionsOf(EXPERIENCE_KINDS);
  protected readonly photoOptions: SelectOption[] = EXPERIENCE_PHOTOS.flatMap((key) => {
    const photo = asPhotoKey(key);
    return photo ? [{ value: key, label: PHOTOS[photo].label, hint: PHOTOS[photo].alt, image: `/fotos/${key}-720.webp` }] : [];
  });
  protected readonly rules = EXPERIENCE_RULES;
  protected readonly label = STATUS_LABEL;
  protected readonly tone = STATUS_TONE;
  protected readonly today = localDate();
  protected readonly when = formatDateTime;
  protected readonly cop = formatCop;
  protected readonly input = computed(() => {
    const d = this.draft();
    return { ...d, startsAt: toIso(d.date, d.time) };
  });

  constructor() {
    effect(() => void this.reload(this.restaurantId()));
  }

  protected patch(change: Partial<Draft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected startNew(): void {
    this.form.clear();
    this.draft.set({ ...EMPTY, date: localDate(14) });
    this.editing.set('new');
  }

  protected startEdit(e: ExperienceView): void {
    this.form.clear();
    const local = new Date(new Date(e.startsAt).getTime() - 5 * 3_600_000).toISOString();
    this.draft.set({
      title: e.title,
      kind: e.kind,
      description: e.description,
      date: local.slice(0, 10),
      time: local.slice(11, 16),
      durationMinutes: e.durationMinutes,
      capacity: e.capacity,
      priceCop: e.priceCop,
      photo: e.photo ?? EXPERIENCE_PHOTOS[0],
    });
    this.editing.set(e.id);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const { date: _d, time: _t, ...rest } = this.input();
    const parsed: ExperienceInput | null = this.form.validate(experienceSchema, rest);
    if (!parsed) return;
    const id = this.editing();
    await this.run(async () => {
      const saved = id === 'new' || !id ? await this.api.create(this.restaurantId(), parsed) : await this.api.update(this.restaurantId(), id, parsed);
      this.upsert(saved);
      this.editing.set(null);
      this.toasts.success('Guardada como borrador. Publícala cuando esté lista.');
    });
  }

  protected publish(e: ExperienceView): Promise<void> {
    return this.run(async () => {
      this.upsert(await this.api.publish(this.restaurantId(), e.id));
      this.toasts.success('Experiencia publicada');
    });
  }

  protected cancel(e: ExperienceView): Promise<void> {
    return this.run(async () => {
      this.upsert(await this.api.cancel(this.restaurantId(), e.id));
      this.confirmCancel.set(null);
      this.toasts.success('Experiencia cancelada. Avisamos por correo a cada inscrito.');
    });
  }

  protected async toggleAttendees(e: ExperienceView): Promise<void> {
    if (this.attendeesOf() === e.id) {
      this.attendeesOf.set(null);
      return;
    }
    await this.run(async () => {
      this.attendees.set(await this.api.attendees(this.restaurantId(), e.id));
      this.attendeesOf.set(e.id);
    });
  }

  private upsert(saved: ExperienceView): void {
    this.items.update((list) => (list.some((x) => x.id === saved.id) ? list.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...list]));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (e) {
      const error = toApiError(e);
      this.form.set(error.fieldErrors);
      this.toasts.error(error.message);
    } finally {
      this.busy.set(false);
    }
  }

  private async reload(restaurantId: string): Promise<void> {
    try {
      this.items.set(await this.api.ownerList(restaurantId));
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    }
  }
}
