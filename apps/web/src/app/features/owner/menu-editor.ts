import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import {
  DISH_PHOTOS,
  MENU_CATEGORIES,
  menuItemSchema,
  type MenuCategory,
  type MenuItemInput,
  type MenuItemView,
} from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { OwnerApi } from '../../core/api/restaurants.api';
import { ToastService } from '../../core/ui/toast.service';
import { formatCop } from '../../shared/format';
import { PHOTOS } from '../../shared/photos';
import { Field } from '../../shared/ui/field';
import { createFormErrors } from '../../shared/zod-form';
import { optionsOf, Select } from '../../shared/ui/select';

const EMPTY: MenuItemInput = {
  category: 'Platos fuertes',
  name: '',
  description: '',
  priceCop: 0,
  photo: null,
  available: true,
};

/** Carta del restaurante: lista por categoría y formulario para crear o editar un plato. */
@Component({
  selector: 'qfb-menu-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Field, Select],
  template: `
    <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-labelledby="carta-actual">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="carta-actual" class="text-2xl">Carta actual</h2>
          <p class="text-sm text-ink-soft">{{ items().length }} {{ items().length === 1 ? 'plato' : 'platos' }}</p>
        </div>
        @if (items().length === 0) {
          <p class="mt-6 rounded-3xl border border-dashed border-line p-8 text-center text-ink-soft">
            Aún no hay platos. Agrega el primero con el formulario.
          </p>
        }
        @for (group of groups(); track group.category) {
          <h3 class="mt-8 eyebrow">{{ group.category }}</h3>
          <ul class="mt-3 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-cream">
            @for (item of group.items; track item.id) {
              <li class="flex items-center gap-4 p-3" [class.opacity-60]="!item.available">
                @if (item.photo) {
                  <img class="size-16 shrink-0 rounded-2xl object-cover" [src]="'/fotos/' + item.photo + '-720.webp'" alt="" width="64" height="64" loading="lazy" />
                } @else {
                  <span class="grid size-16 shrink-0 place-items-center rounded-2xl bg-paper-deep text-xs text-ink-soft">Sin foto</span>
                }
                <div class="min-w-0 flex-1">
                  <p class="truncate font-semibold text-forest-900">{{ item.name }}</p>
                  <p class="text-sm text-ink-soft">{{ cop(item.priceCop) }}@if (!item.available) { · <span class="font-semibold text-terracotta-700">Agotado</span> }</p>
                </div>
                <div class="flex shrink-0 gap-2">
                  <button type="button" class="btn-ghost !px-4 !py-2" (click)="edit(item)" [attr.aria-label]="'Editar ' + item.name">Editar</button>
                  @if (confirmDelete() === item.id) {
                    <button type="button" class="btn !px-4 !py-2 bg-terracotta-600 text-cream hover:bg-terracotta-700" [disabled]="busy()" (click)="remove(item)">Confirmar</button>
                  } @else {
                    <button type="button" class="btn-ghost !px-4 !py-2" (click)="confirmDelete.set(item.id)" [attr.aria-label]="'Quitar ' + item.name">Quitar</button>
                  }
                </div>
              </li>
            }
          </ul>
        }
      </section>

      <section class="card h-fit p-6 lg:sticky lg:top-24" aria-labelledby="form-plato">
        <h2 id="form-plato" class="text-2xl">{{ editingId() ? 'Editar plato' : 'Nuevo plato' }}</h2>
        <form class="mt-5 grid gap-4" novalidate (submit)="submit($event)">
          <qfb-field label="Categoría" for="m-cat" [error]="form.errors()['category']">
            <qfb-select inputId="m-cat" [options]="categoryOptions" [value]="value().category" (valueChange)="patch({ category: $any($event) })" />
          </qfb-field>
          <qfb-field label="Nombre del plato" for="m-name" [error]="form.errors()['name']">
            <input id="m-name" class="field-input" maxlength="80" [value]="value().name" [attr.aria-invalid]="!!form.errors()['name']" (input)="patch({ name: $any($event.target).value })" />
          </qfb-field>
          <qfb-field label="Descripción" for="m-desc" [error]="form.errors()['description']" hint="Ingredientes y preparación, máximo 240 caracteres.">
            <textarea id="m-desc" class="field-input" rows="3" maxlength="240" [value]="value().description" (input)="patch({ description: $any($event.target).value })"></textarea>
          </qfb-field>
          <qfb-field label="Precio (pesos)" for="m-price" [error]="form.errors()['priceCop']" hint="Sin puntos ni decimales, por ejemplo 38000.">
            <input id="m-price" type="number" inputmode="numeric" min="1000" step="100" class="field-input" [value]="value().priceCop || ''" [attr.aria-invalid]="!!form.errors()['priceCop']" (input)="patch({ priceCop: +$any($event.target).value })" />
          </qfb-field>
          <label class="flex items-center gap-3 text-sm font-semibold text-forest-900">
            <input type="checkbox" class="size-5 accent-forest-700" [checked]="value().available" (change)="patch({ available: $any($event.target).checked })" />
            Disponible hoy
          </label>
          <fieldset>
            <legend class="text-sm font-semibold text-forest-900">Foto</legend>
            <div class="mt-2 grid max-h-64 grid-cols-4 gap-2 overflow-y-auto pr-1">
              <label class="group block cursor-pointer">
                <input type="radio" name="m-photo" class="peer sr-only" [checked]="value().photo === null" (change)="patch({ photo: null })" />
                <span class="grid aspect-square place-items-center rounded-xl bg-paper-deep text-[0.65rem] font-semibold text-ink-soft ring-offset-2 ring-offset-cream peer-checked:ring-3 peer-checked:ring-terracotta-600 peer-focus-visible:outline-2 peer-focus-visible:outline-forest-700">Sin foto</span>
              </label>
              @for (key of photos; track key) {
                <label class="group block cursor-pointer" [title]="photoInfo[key].label">
                  <input type="radio" name="m-photo" class="peer sr-only" [checked]="value().photo === key" (change)="patch({ photo: key })" [attr.aria-label]="photoInfo[key].label" />
                  <img class="aspect-square w-full rounded-xl object-cover ring-offset-2 ring-offset-cream transition peer-checked:ring-3 peer-checked:ring-terracotta-600 peer-focus-visible:outline-2 peer-focus-visible:outline-forest-700 group-hover:opacity-90" [src]="'/fotos/' + key + '-720.webp'" alt="" width="96" height="96" loading="lazy" />
                </label>
              }
            </div>
          </fieldset>
          <div class="flex flex-wrap gap-3 pt-2">
            <button type="submit" class="btn-forest" [disabled]="busy()">{{ busy() ? 'Guardando…' : editingId() ? 'Guardar cambios' : 'Agregar a la carta' }}</button>
            @if (editingId()) { <button type="button" class="btn-ghost" (click)="reset()">Cancelar</button> }
          </div>
        </form>
      </section>
    </div>
  `,
})
export class MenuEditor {
  readonly restaurantId = input.required<string>();

  private readonly api = inject(OwnerApi);
  private readonly toasts = inject(ToastService);

  protected readonly categories = MENU_CATEGORIES;
  protected readonly categoryOptions = optionsOf(MENU_CATEGORIES);
  protected readonly photos = DISH_PHOTOS;
  protected readonly photoInfo = PHOTOS;
  protected readonly cop = formatCop;
  protected readonly form = createFormErrors();
  protected readonly items = signal<MenuItemView[]>([]);
  protected readonly value = signal<MenuItemInput>(EMPTY);
  protected readonly editingId = signal<string | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly groups = computed(() =>
    MENU_CATEGORIES.map((category: MenuCategory) => ({
      category,
      items: this.items().filter((i) => i.category === category),
    })).filter((g) => g.items.length > 0),
  );

  constructor() {
    effect(() => {
      this.api
        .menu(this.restaurantId())
        .then((list) => this.items.set(list))
        .catch((e: unknown) => this.toasts.error(toApiError(e).message));
    });
  }

  protected patch(change: Partial<MenuItemInput>): void {
    this.value.update((v) => ({ ...v, ...change }));
  }

  protected edit(item: MenuItemView): void {
    const { id: _id, ...rest } = item;
    this.editingId.set(item.id);
    this.value.set(rest);
    this.form.clear();
  }

  protected reset(): void {
    this.editingId.set(null);
    this.value.set(EMPTY);
    this.form.clear();
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const valid = this.form.validate(menuItemSchema, this.value());
    if (!valid) return;
    const editing = this.editingId();
    this.busy.set(true);
    try {
      const saved = editing
        ? await this.api.updateMenuItem(this.restaurantId(), editing, valid)
        : await this.api.addMenuItem(this.restaurantId(), valid);
      this.items.update((list) => (editing ? list.map((i) => (i.id === editing ? saved : i)) : [...list, saved]));
      this.toasts.success(editing ? 'Plato actualizado' : 'Plato agregado a la carta');
      this.reset();
    } catch (e) {
      const error = toApiError(e);
      this.form.set(error.fieldErrors);
      this.toasts.error(error.message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(item: MenuItemView): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.deleteMenuItem(this.restaurantId(), item.id);
      this.items.update((list) => list.filter((i) => i.id !== item.id));
      if (this.editingId() === item.id) this.reset();
      this.toasts.success(`${item.name} se quitó de la carta`);
    } catch (e) {
      this.toasts.error(toApiError(e).message);
    } finally {
      this.busy.set(false);
      this.confirmDelete.set(null);
    }
  }
}
