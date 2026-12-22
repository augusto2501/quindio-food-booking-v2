import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import {
  CUISINES,
  MUNICIPALITIES,
  RESERVATION_MINUTES_OPTIONS,
  restaurantProfileSchema,
  type RestaurantDetail,
  type RestaurantProfileInput,
} from '@qfb/contracts';
import { createFormErrors } from '../../shared/zod-form';
import { Field } from '../../shared/ui/field';

const EMPTY: RestaurantProfileInput = {
  name: '',
  description: '',
  municipality: 'Armenia',
  address: '',
  cuisine: 'Típica paisa',
  phone: '',
  priceLevel: 2,
  reservationMinutes: 90,
};

/** Formulario del perfil; valida con el mismo esquema que la API antes de enviar. */
@Component({
  selector: 'qfb-profile-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Field],
  template: `
    <form class="grid gap-5 sm:grid-cols-2" novalidate (submit)="submit($event)">
      <qfb-field class="sm:col-span-2" label="Nombre del restaurante" for="p-name" [error]="form.errors()['name']">
        <input id="p-name" class="field-input" maxlength="80" [value]="value().name" [attr.aria-invalid]="!!form.errors()['name']" (input)="patch({ name: $any($event.target).value })" />
      </qfb-field>
      <qfb-field class="sm:col-span-2" label="Descripción" for="p-desc" [error]="form.errors()['description']" hint="Mínimo 40 caracteres: qué lo hace especial, la vista, los platos.">
        <textarea id="p-desc" class="field-input" rows="4" maxlength="1200" [value]="value().description" [attr.aria-invalid]="!!form.errors()['description']" (input)="patch({ description: $any($event.target).value })"></textarea>
      </qfb-field>
      <qfb-field label="Municipio" for="p-mun" [error]="form.errors()['municipality']">
        <select id="p-mun" class="field-input" (change)="patch({ municipality: $any($event.target).value })">
          @for (m of municipalities; track m) { <option [value]="m" [selected]="m === value().municipality">{{ m }}</option> }
        </select>
      </qfb-field>
      <qfb-field label="Tipo de cocina" for="p-cui" [error]="form.errors()['cuisine']">
        <select id="p-cui" class="field-input" (change)="patch({ cuisine: $any($event.target).value })">
          @for (c of cuisines; track c) { <option [value]="c" [selected]="c === value().cuisine">{{ c }}</option> }
        </select>
      </qfb-field>
      <qfb-field label="Dirección" for="p-addr" [error]="form.errors()['address']">
        <input id="p-addr" class="field-input" maxlength="160" [value]="value().address" [attr.aria-invalid]="!!form.errors()['address']" (input)="patch({ address: $any($event.target).value })" />
      </qfb-field>
      <qfb-field label="Celular de reservas" for="p-phone" [error]="form.errors()['phone']">
        <input id="p-phone" type="tel" class="field-input" [value]="value().phone" [attr.aria-invalid]="!!form.errors()['phone']" (input)="patch({ phone: $any($event.target).value })" />
      </qfb-field>
      <qfb-field label="Nivel de precio" for="p-price" [error]="form.errors()['priceLevel']">
        <select id="p-price" class="field-input" (change)="patch({ priceLevel: +$any($event.target).value })">
          @for (n of [1, 2, 3, 4]; track n) { <option [value]="n" [selected]="n === value().priceLevel">{{ '$'.repeat(n) }}</option> }
        </select>
      </qfb-field>
      <qfb-field label="Duración de cada reserva" for="p-min" [error]="form.errors()['reservationMinutes']">
        <select id="p-min" class="field-input" (change)="patch({ reservationMinutes: +$any($event.target).value })">
          @for (m of minutes; track m) { <option [value]="m" [selected]="m === value().reservationMinutes">{{ m }} minutos</option> }
        </select>
      </qfb-field>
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
  protected readonly form = createFormErrors();
  protected readonly value = signal<RestaurantProfileInput>(EMPTY);

  constructor() {
    effect(() => {
      const r = this.initial();
      if (r) {
        const { name, description, municipality, address, cuisine, phone, priceLevel, reservationMinutes } = r;
        this.value.set({ name, description, municipality, address, cuisine, phone, priceLevel, reservationMinutes });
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
