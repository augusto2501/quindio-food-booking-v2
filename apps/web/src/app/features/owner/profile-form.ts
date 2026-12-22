import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import {
  COVER_PHOTOS,
  CUISINES,
  MUNICIPALITIES,
  RESERVATION_MINUTES_OPTIONS,
  restaurantProfileSchema,
  type RestaurantDetail,
  type RestaurantProfileInput,
} from '@qfb/contracts';
import { createFormErrors } from '../../shared/zod-form';
import { Field } from '../../shared/ui/field';
import { PHOTOS } from '../../shared/photos';
import { priceRange } from '../../shared/format';
import { optionsOf, Select, type SelectOption } from '../../shared/ui/select';

const EMPTY: RestaurantProfileInput = {
  name: '',
  description: '',
  municipality: 'Armenia',
  address: '',
  cuisine: 'Típica paisa',
  phone: '',
  priceLevel: 2,
  reservationMinutes: 90,
  coverPhoto: null,
};

/** Formulario del perfil; valida con el mismo esquema que la API antes de enviar. */
@Component({
  selector: 'qfb-profile-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Field, Select],
  template: `
    <form class="grid gap-5 sm:grid-cols-2" novalidate (submit)="submit($event)">
      <qfb-field class="sm:col-span-2" label="Nombre del restaurante" for="p-name" [error]="form.errors()['name']">
        <input id="p-name" class="field-input" maxlength="80" [value]="value().name" [attr.aria-invalid]="!!form.errors()['name']" (input)="patch({ name: $any($event.target).value })" />
      </qfb-field>
      <qfb-field class="sm:col-span-2" label="Descripción" for="p-desc" [error]="form.errors()['description']" hint="Mínimo 40 caracteres: qué lo hace especial, la vista, los platos.">
        <textarea id="p-desc" class="field-input" rows="4" maxlength="1200" [value]="value().description" [attr.aria-invalid]="!!form.errors()['description']" (input)="patch({ description: $any($event.target).value })"></textarea>
      </qfb-field>
      <qfb-field label="Municipio" for="p-mun" [error]="form.errors()['municipality']">
        <qfb-select inputId="p-mun" [options]="municipalityOptions" [value]="value().municipality" (valueChange)="patch({ municipality: $any($event) })" />
      </qfb-field>
      <qfb-field label="Tipo de cocina" for="p-cui" [error]="form.errors()['cuisine']">
        <qfb-select inputId="p-cui" [options]="cuisineOptions" [value]="value().cuisine" (valueChange)="patch({ cuisine: $any($event) })" />
      </qfb-field>
      <qfb-field label="Dirección" for="p-addr" [error]="form.errors()['address']">
        <input id="p-addr" class="field-input" maxlength="160" [value]="value().address" [attr.aria-invalid]="!!form.errors()['address']" (input)="patch({ address: $any($event.target).value })" />
      </qfb-field>
      <qfb-field label="Celular de reservas" for="p-phone" [error]="form.errors()['phone']">
        <input id="p-phone" type="tel" class="field-input" [value]="value().phone" [attr.aria-invalid]="!!form.errors()['phone']" (input)="patch({ phone: $any($event.target).value })" />
      </qfb-field>
      <qfb-field label="Nivel de precio" for="p-price" [error]="form.errors()['priceLevel']">
        <qfb-select inputId="p-price" [options]="priceOptions" [value]="'' + value().priceLevel" (valueChange)="patch({ priceLevel: +$event })" />
      </qfb-field>
      <qfb-field label="Duración de cada reserva" for="p-min" [error]="form.errors()['reservationMinutes']">
        <qfb-select inputId="p-min" [options]="minuteOptions" [value]="'' + value().reservationMinutes" (valueChange)="patch({ reservationMinutes: +$event })" />
      </qfb-field>
      <fieldset class="sm:col-span-2">
        <legend class="text-sm font-semibold text-forest-900">Foto de portada</legend>
        <p class="mt-1 text-xs text-ink-soft">Fotos con licencia libre de la región. Sin foto, se usa una portada ilustrada según el tipo de cocina.</p>
        <div class="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <label class="group block cursor-pointer">
            <input type="radio" name="p-cover" class="peer sr-only" [checked]="value().coverPhoto === null" (change)="patch({ coverPhoto: null })" />
            <span class="grid aspect-[4/3] place-items-center bg-forest-900 rounded-xl ring-offset-2 ring-offset-cream transition peer-checked:ring-3 peer-checked:ring-terracotta-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-forest-700 group-hover:opacity-90 text-center text-xs font-semibold text-gold-300">Ilustrada</span>
            <span class="mt-1.5 block text-xs text-ink-soft peer-checked:font-bold peer-checked:text-terracotta-700">Sin foto</span>
          </label>
          @for (key of photos; track key) {
            <label class="group block cursor-pointer">
              <input type="radio" name="p-cover" class="peer sr-only" [value]="key" [checked]="value().coverPhoto === key" (change)="patch({ coverPhoto: key })" />
              <img class="aspect-[4/3] w-full object-cover rounded-xl ring-offset-2 ring-offset-cream transition peer-checked:ring-3 peer-checked:ring-terracotta-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-forest-700 group-hover:opacity-90" [src]="'/fotos/' + key + '-720.webp'" alt="" loading="lazy" width="720" height="540" />
              <span class="mt-1.5 block text-xs text-ink-soft peer-checked:font-bold peer-checked:text-terracotta-700">{{ photoInfo[key].label }}</span>
            </label>
          }
        </div>
      </fieldset>
      <div class="sm:col-span-2">
        <button type="submit" class="btn-forest" [disabled]="busy()">{{ busy() ? 'Guardando…' : submitLabel() }}</button>
      </div>
    </form>
  `,
})
export class ProfileForm {
  readonly initial = input<RestaurantDetail | null>(null);
  readonly busy = input(false);
  readonly submitLabel = input('Guardar perfil');
  readonly save = output<RestaurantProfileInput>();

  protected readonly municipalities = MUNICIPALITIES;
  protected readonly cuisines = CUISINES;
  protected readonly minutes = RESERVATION_MINUTES_OPTIONS;
  protected readonly municipalityOptions = optionsOf(MUNICIPALITIES);
  protected readonly cuisineOptions = optionsOf(CUISINES);
  protected readonly priceOptions: SelectOption[] = [1, 2, 3, 4].map((n) => ({ value: String(n), label: '$'.repeat(n), hint: priceRange(n) }));
  protected readonly minuteOptions: SelectOption[] = RESERVATION_MINUTES_OPTIONS.map((m) => ({ value: String(m), label: `${m} minutos`, hint: 'Duración de cada turno de mesa' }));
  protected readonly photos = COVER_PHOTOS;
  protected readonly photoInfo = PHOTOS;
  protected readonly form = createFormErrors();
  protected readonly value = signal<RestaurantProfileInput>(EMPTY);

  constructor() {
    effect(() => {
      const r = this.initial();
      if (r) {
        const { name, description, municipality, address, cuisine, phone, priceLevel, reservationMinutes, coverPhoto } = r;
        this.value.set({ name, description, municipality, address, cuisine, phone, priceLevel, reservationMinutes, coverPhoto });
      }
    });
  }

  protected patch(change: Partial<RestaurantProfileInput>): void {
    this.value.update((v) => ({ ...v, ...change }));
  }

  /** El servidor puede rechazar campos (p. ej. nombre repetido): los muestra en el campo. */
  setServerErrors(errors: Record<string, string>): void {
    this.form.set(errors);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const valid = this.form.validate(restaurantProfileSchema, this.value());
    if (valid) this.save.emit(valid);
  }
}
