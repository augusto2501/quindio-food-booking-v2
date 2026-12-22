import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../core/ui/toast.service';

@Component({
  selector: 'qfb-toast-outlet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex max-w-md animate-rise items-start gap-3 rounded-2xl px-5 py-3.5 text-sm font-medium shadow-(--shadow-float)"
          [class]="toast.kind === 'error' ? 'bg-danger text-cream' : toast.kind === 'success' ? 'bg-forest-900 text-cream' : 'bg-ink text-cream'"
          [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
        >
          <span class="flex-1">{{ toast.message }}</span>
          <button type="button" class="opacity-70 hover:opacity-100" aria-label="Cerrar aviso" (click)="toasts.dismiss(toast.id)">✕</button>
        </div>
      }
    </div>
  `,
})
export class ToastOutlet {
  protected readonly toasts = inject(ToastService);
}
