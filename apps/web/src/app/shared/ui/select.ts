import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

export interface SelectOption {
  value: string;
  label: string;
  /** Segunda línea discreta: una cifra, una descripción corta. */
  hint?: string;
  /** Miniatura (p. ej. la foto de una experiencia). */
  image?: string;
}

let nextId = 0;
const TYPEAHEAD_RESET_MS = 700;

/**
 * Desplegable propio con el patrón ARIA "select-only combobox": el botón
 * anuncia el valor, la lista es un listbox y la opción activa se comunica con
 * aria-activedescendant. Teclado: flechas, Inicio/Fin, escribir para buscar,
 * Enter/Espacio para elegir, Escape para cerrar. El valor vacío ('') es la
 * opción "todas" cuando hay `placeholder`.
 */
@Component({
  selector: 'qfb-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative block',
    '(document:pointerdown)': 'onOutside($event)',
  },
  styles: `
    .panel { transform-origin: top center; animation: open 220ms var(--ease-out-expo) both; }
    @keyframes open { from { opacity: 0; transform: translateY(-6px) scale(0.98); } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
  `,
  template: `
    <button #trigger type="button" [id]="inputId()" role="combobox" aria-haspopup="listbox"
      [attr.aria-expanded]="open()" [attr.aria-controls]="listId" [attr.aria-activedescendant]="open() && active() >= 0 ? optionId(active()) : null"
      [attr.aria-invalid]="invalid() || null" [attr.aria-label]="ariaLabel() || null"
      class="group flex w-full items-center justify-between gap-3 text-left transition duration-200 ease-(--ease-out-expo) focus:outline-none"
      [class]="variant() === 'bare'
        ? 'rounded-2xl px-4 py-3 font-semibold text-forest-900 hover:bg-paper/70'
        : 'rounded-xl border bg-cream px-4 py-3 text-[0.95rem] ' + (open() ? 'border-gold-500 ring-4 ring-gold-300/35' : invalid() ? 'border-danger' : 'border-line hover:border-gold-500/70') + ' focus-visible:border-gold-500 focus-visible:ring-4 focus-visible:ring-gold-300/35'"
      (click)="toggle()" (keydown)="onKey($event)">
      <span class="flex min-w-0 items-center gap-3">
        @if (selected()?.image; as img) { <img [src]="img" alt="" width="28" height="28" class="size-7 shrink-0 rounded-lg object-cover" /> }
        <span class="truncate" [class.text-ink-soft]="!selected()">{{ selected()?.label ?? placeholder() }}</span>
      </span>
      <svg viewBox="0 0 20 20" class="size-4 shrink-0 text-gold-700 transition-transform duration-300 ease-(--ease-out-expo)" [class.rotate-180]="open()" aria-hidden="true">
        <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    @if (open()) {
      <ul #list [id]="listId" role="listbox" tabindex="-1" [attr.aria-labelledby]="inputId()"
        class="panel absolute inset-x-0 z-40 mt-2 max-h-80 min-w-56 overflow-auto rounded-2xl border border-gold-300/70 bg-cream p-1.5 shadow-(--shadow-float) ring-1 ring-forest-900/5">
        @for (o of all(); track o.value; let i = $index) {
          <li [id]="optionId(i)" role="option" [attr.aria-selected]="o.value === value()"
            class="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150"
            [class]="i === active() ? 'bg-forest-900 text-cream' : o.value === value() ? 'bg-paper text-forest-900' : 'text-ink'"
            (pointerenter)="active.set(i)" (pointerdown)="$event.preventDefault()" (click)="choose(i)">
            @if (o.image) { <img [src]="o.image" alt="" width="40" height="40" loading="lazy" class="size-10 shrink-0 rounded-lg object-cover" /> }
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-semibold">{{ o.label }}</span>
              @if (o.hint) { <span class="block truncate text-xs" [class]="i === active() ? 'text-cream/70' : 'text-ink-soft'">{{ o.hint }}</span> }
            </span>
            <svg viewBox="0 0 20 20" class="size-4 shrink-0" [class]="i === active() ? 'text-gold-300' : 'text-gold-700'" [class.invisible]="o.value !== value()" aria-hidden="true">
              <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </li>
        }
      </ul>
    }
  `,
})
export class Select {
  readonly options = input.required<readonly SelectOption[]>();
  readonly value = model<string>('');
  /** Si se da, aparece como primera opción con valor ''. */
  readonly placeholder = input<string>('');
  readonly inputId = input<string>(`qfb-select-${nextId++}`);
  readonly ariaLabel = input<string>('');
  readonly invalid = input(false);
  readonly variant = input<'field' | 'bare'>('field');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly list = viewChild<ElementRef<HTMLUListElement>>('list');
  protected readonly listId = `qfb-listbox-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  private typed = '';
  private typedAt = 0;

  protected readonly all = computed<SelectOption[]>(() =>
    this.placeholder() ? [{ value: '', label: this.placeholder() }, ...this.options()] : [...this.options()],
  );
  protected readonly selected = computed(() => this.all().find((o) => o.value === this.value() && (o.value !== '' || this.placeholder())));
  protected optionId = (i: number) => `${this.listId}-${i}`;

  protected toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  protected choose(index: number): void {
    const option = this.all()[index];
    if (option) this.value.set(option.value);
    this.close();
  }

  protected onOutside(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close(false);
  }

  protected onKey(event: KeyboardEvent): void {
    const last = this.all().length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => (this.open() ? this.move(Math.min(last, this.active() + 1)) : this.show()),
      ArrowUp: () => (this.open() ? this.move(Math.max(0, this.active() - 1)) : this.show()),
      Home: () => this.open() && this.move(0),
      End: () => this.open() && this.move(last),
      Enter: () => (this.open() ? this.choose(this.active()) : this.show()),
      ' ': () => (this.open() ? this.choose(this.active()) : this.show()),
      Escape: () => this.open() && this.close(),
    };
    const action = keys[event.key];
    if (action) {
      if (event.key !== 'Escape' || this.open()) event.preventDefault();
      action();
      return;
    }
    if (event.key === 'Tab') {
      this.close(false);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) this.typeahead(event.key);
  }

  private show(): void {
    this.open.set(true);
    this.move(Math.max(0, this.all().findIndex((o) => o.value === this.value())));
  }

  private close(refocus = true): void {
    this.open.set(false);
    if (refocus) this.trigger().nativeElement.focus();
  }

  private move(index: number): void {
    this.active.set(index);
    // Tras pintar la lista, se asegura que la opción activa quede a la vista.
    queueMicrotask(() => this.list()?.nativeElement.querySelector(`#${CSS.escape(this.optionId(index))}`)?.scrollIntoView?.({ block: 'nearest' }));
  }

  private typeahead(char: string): void {
    const now = Date.now();
    this.typed = now - this.typedAt > TYPEAHEAD_RESET_MS ? char : this.typed + char;
    this.typedAt = now;
    const query = this.typed.toLocaleLowerCase('es');
    const index = this.all().findIndex((o) => o.label.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').startsWith(query.normalize('NFD').replace(/\p{M}/gu, '')));
    if (index < 0) return;
    if (!this.open()) this.open.set(true);
    this.move(index);
  }
}

/** Opciones a partir de un catálogo de textos (municipios, cocinas…). */
export const optionsOf = (list: readonly string[], hint?: (value: string) => string | undefined): SelectOption[] =>
  list.map((value) => ({ value, label: value, hint: hint?.(value) }));
