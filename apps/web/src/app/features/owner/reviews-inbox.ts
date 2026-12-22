import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { REVIEW_RULES, reviewReplySchema, type ReviewsPage, type ReviewView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReviewsApi } from '../../core/api/reviews.api';
import { ToastService } from '../../core/ui/toast.service';
import { formatMonthYear } from '../../shared/format';
import { Stars } from '../../shared/ui/stars';
import { createFormErrors } from '../../shared/zod-form';

/** Reseñas recibidas: las que no tienen respuesta van primero en la atención del dueño. */
@Component({
  selector: 'qfb-reviews-inbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Stars],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="text-2xl">Reseñas de tus clientes</h2>
        <p class="mt-1 text-sm text-ink-soft">Todas son de personas que vinieron con reserva. Responder muestra que escuchas.</p>
      </div>
      @if (page(); as p) {
        @if (p.summary.count) {
          <div class="flex items-center gap-3 rounded-2xl bg-forest-900 px-5 py-3 text-cream">
            <span class="font-display text-3xl">{{ p.summary.average.toLocaleString('es-CO', { minimumFractionDigits: 1 }) }}</span>
            <span><qfb-stars [value]="p.summary.average" [size]="14" /><span class="block text-xs text-cream/75">{{ p.summary.count }} reseñas · {{ pending() }} sin responder</span></span>
          </div>
        }
      }
    </div>

    @if (error()) {
      <p class="mt-6 rounded-2xl bg-terracotta-50 p-5 text-terracotta-700" role="alert">{{ error() }}</p>
    } @else if (reviews().length === 0 && page()) {
      <p class="mt-6 rounded-3xl border border-dashed border-line p-8 text-center text-ink-soft">
        Aún no tienes reseñas. Llegan cuando marcas una reserva como "Llegó" y el cliente opina.
      </p>
    }
    <ul class="mt-6 space-y-4">
      @for (r of reviews(); track r.id) {
        <li class="rounded-3xl border bg-cream p-5" [class]="r.reply ? 'border-line' : 'border-gold-500/60'">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p><strong class="text-forest-900">{{ r.authorName }}</strong> <span class="text-xs text-ink-soft">· visitó en {{ month(r.visitedOn) }}</span></p>
            <span class="flex items-center gap-2">
              <qfb-stars [value]="r.rating" [size]="14" />
              @if (!r.reply) { <span class="rounded-full bg-gold-300/40 px-2.5 py-0.5 text-xs font-bold text-warning">Sin responder</span> }
            </span>
          </div>
          <p class="mt-3 leading-relaxed whitespace-pre-line">{{ r.comment }}</p>

          @if (editing() === r.id) {
            <form class="mt-4 grid gap-3" novalidate (submit)="save($event, r)">
              <label class="field-label" [attr.for]="'resp-' + r.id">Tu respuesta pública</label>
              <textarea [id]="'resp-' + r.id" class="field-input" rows="3" [attr.maxlength]="max" [value]="draft()"
                [attr.aria-invalid]="!!form.errors()['reply']" (input)="draft.set($any($event.target).value)"></textarea>
              @if (form.errors()['reply']) { <p class="field-error" role="alert">{{ form.errors()['reply'] }}</p> }
              <div class="flex gap-3">
                <button type="submit" class="btn-forest" [disabled]="busy()">{{ busy() ? 'Publicando…' : 'Publicar respuesta' }}</button>
                <button type="button" class="btn-ghost" (click)="editing.set(null)">Cancelar</button>
              </div>
            </form>
          } @else if (r.reply) {
            <div class="mt-4 rounded-2xl border-l-4 border-forest-500 bg-forest-50 px-4 py-3">
              <p class="text-xs font-bold tracking-widest text-forest-700 uppercase">Tu respuesta</p>
              <p class="mt-1 text-sm whitespace-pre-line text-forest-900">{{ r.reply }}</p>
              <button type="button" class="mt-2 text-xs font-semibold text-forest-700 underline-offset-4 hover:underline" (click)="edit(r)">Editar respuesta</button>
            </div>
          } @else {
            <button type="button" class="btn-ghost mt-4 !py-2" (click)="edit(r)">Responder</button>
          }
        </li>
      }
    </ul>
    @if (hasMore()) {
      <button type="button" class="btn-ghost mt-5" (click)="more()">Ver más reseñas</button>
    }
  `,
})
export class ReviewsInbox {
  readonly restaurantId = input.required<string>();

  private readonly api = inject(ReviewsApi);
  private readonly toasts = inject(ToastService);
  protected readonly page = signal<ReviewsPage | null>(null);
  protected readonly reviews = signal<ReviewView[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal('');
  protected readonly busy = signal(false);
  protected readonly form = createFormErrors();
  protected readonly max = REVIEW_RULES.replyMax;
  protected readonly month = formatMonthYear;

  protected readonly pending = computed(() => this.reviews().filter((r) => !r.reply).length);
  protected readonly hasMore = computed(() => !!this.page() && this.reviews().length < this.page()!.total);

  constructor() {
    effect(() => void this.load(this.restaurantId(), 1));
  }

  protected more(): void {
    const p = this.page();
    if (p) void this.load(this.restaurantId(), p.page + 1);
  }

  protected edit(review: ReviewView): void {
    this.form.clear();
    this.draft.set(review.reply ?? '');
    this.editing.set(review.id);
  }

  protected async save(event: Event, review: ReviewView): Promise<void> {
    event.preventDefault();
    const input = this.form.validate(reviewReplySchema, { reply: this.draft() });
    if (!input) return;
    this.busy.set(true);
    try {
      const updated = await this.api.reply(this.restaurantId(), review.id, input.reply);
      this.reviews.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      this.editing.set(null);
      this.toasts.success('Respuesta publicada');
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  private async load(restaurantId: string, page: number): Promise<void> {
    try {
      const result = await this.api.ownerPage(restaurantId, page);
      this.page.set(result);
      this.reviews.update((list) => (page === 1 ? result.items : [...list, ...result.items]));
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }
}
