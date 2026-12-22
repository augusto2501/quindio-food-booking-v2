import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { createReviewSchema, REVIEW_RULES, type MyReviewView, type ReservationView } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { ReviewsApi } from '../../core/api/reviews.api';
import { ToastService } from '../../core/ui/toast.service';
import { StarPicker } from '../../shared/ui/stars';
import { createFormErrors } from '../../shared/zod-form';

/** Reseña de una visita cumplida: estrellas + comentario, validados con el mismo esquema de la API. */
@Component({
  selector: 'qfb-review-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StarPicker],
  template: `
    <form class="grid gap-4 rounded-2xl bg-paper p-5" novalidate (submit)="submit($event)">
      <qfb-star-picker [(value)]="rating" [name]="'estrellas-' + reservation().id" [legend]="'¿Cómo te fue en ' + reservation().restaurantName + '?'" />
      @if (form.errors()['rating']) { <p class="field-error" role="alert">{{ form.errors()['rating'] }}</p> }
      <div>
        <label class="field-label" [attr.for]="'comentario-' + reservation().id">Cuéntale a otros comensales</label>
        <textarea [id]="'comentario-' + reservation().id" class="field-input" rows="4" [attr.maxlength]="max"
          placeholder="¿Qué pediste? ¿Cómo fue la atención y el lugar?" [attr.aria-invalid]="!!form.errors()['comment']"
          (input)="comment.set($any($event.target).value)"></textarea>
        <div class="mt-1 flex justify-between text-xs text-ink-soft">
          @if (form.errors()['comment']) { <span class="field-error !mt-0" role="alert">{{ form.errors()['comment'] }}</span> } @else { <span>Se publica con tu nombre y la inicial del apellido.</span> }
          <span>{{ comment().length }}/{{ max }}</span>
        </div>
      </div>
      <div class="flex flex-wrap gap-3">
        <button type="submit" class="btn-forest" [disabled]="busy()">{{ busy() ? 'Publicando…' : 'Publicar reseña' }}</button>
        <button type="button" class="btn-ghost" (click)="cancelled.emit()">Ahora no</button>
      </div>
    </form>
  `,
})
export class ReviewForm {
  readonly reservation = input.required<ReservationView>();
  readonly saved = output<MyReviewView>();
  readonly cancelled = output<void>();

  private readonly api = inject(ReviewsApi);
  private readonly toasts = inject(ToastService);
  protected readonly form = createFormErrors();
  protected readonly rating = signal(0);
  protected readonly comment = signal('');
  protected readonly busy = signal(false);
  protected readonly max = REVIEW_RULES.commentMax;

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const input = this.form.validate(createReviewSchema, {
      reservationId: this.reservation().id,
      rating: this.rating(),
      comment: this.comment(),
    });
    if (!input) return;
    this.busy.set(true);
    try {
      const review = await this.api.write(input);
      this.toasts.success('¡Gracias! Tu reseña ya está publicada.');
      this.saved.emit(review);
    } catch (e) {
      const error = toApiError(e);
      this.form.set(error.fieldErrors);
      this.toasts.error(error.message);
    } finally {
      this.busy.set(false);
    }
  }
}
