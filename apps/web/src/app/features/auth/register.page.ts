import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PASSWORD_MIN_LENGTH, registerSchema } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { createFormErrors } from '../../shared/zod-form';
import { Field } from '../../shared/ui/field';
import { AuthShell } from './auth-shell';

type SelfRole = 'CUSTOMER' | 'RESTAURANT_OWNER';

@Component({
  selector: 'qfb-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AuthShell, Field],
  template: `
    <qfb-auth-shell kicker="Crea tu cuenta" quote="Del cafetal a tu mesa, con una reserva confirmada.">
      <h1 class="text-4xl">Registro</h1>
      <p class="mt-2 text-sm text-ink-soft">¿Ya tienes cuenta? <a routerLink="/ingresar" class="font-semibold text-terracotta-700 underline">Ingresa</a></p>

      <form class="mt-8 space-y-5" novalidate (submit)="submit($event)">
        <fieldset>
          <legend class="field-label">Quiero…</legend>
          <div class="grid grid-cols-2 gap-3">
            @for (option of roleOptions; track option.value) {
              <label class="cursor-pointer rounded-2xl border p-4 transition has-[:checked]:border-forest-900 has-[:checked]:bg-forest-50 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-forest-100"
                [class.border-line]="role() !== option.value">
                <input type="radio" name="role" class="sr-only" [value]="option.value" [checked]="role() === option.value" (change)="role.set(option.value)" />
                <span class="block font-display text-lg text-forest-900">{{ option.title }}</span>
                <span class="block text-xs text-ink-soft">{{ option.text }}</span>
              </label>
            }
          </div>
        </fieldset>

        @if (formError()) {
          <p class="rounded-2xl bg-terracotta-50 p-4 text-sm font-medium text-terracotta-700" role="alert">{{ formError() }}</p>
        }
        <qfb-field label="Nombre completo" for="fullName" [error]="form.errors()['fullName']">
          <input id="fullName" class="field-input" autocomplete="name" maxlength="120" [attr.aria-invalid]="!!form.errors()['fullName']" (input)="fullName.set($any($event.target).value)" />
        </qfb-field>
        <div class="grid gap-5 sm:grid-cols-2">
          <qfb-field label="Correo" for="email" [error]="form.errors()['email']">
            <input id="email" type="email" class="field-input" autocomplete="email" [attr.aria-invalid]="!!form.errors()['email']" (input)="email.set($any($event.target).value)" />
          </qfb-field>
          <qfb-field label="Celular" for="phone" [error]="form.errors()['phone']" hint="10 dígitos, empieza por 3">
            <input id="phone" type="tel" inputmode="tel" class="field-input" autocomplete="tel-national" placeholder="310 555 1234" [attr.aria-invalid]="!!form.errors()['phone']" (input)="phone.set($any($event.target).value)" />
          </qfb-field>
        </div>
        <qfb-field label="Contraseña" for="password" [error]="form.errors()['password']" [hint]="'Mínimo ' + minLength + ' caracteres, con letras y números'">
          <input id="password" type="password" class="field-input" autocomplete="new-password" [attr.aria-invalid]="!!form.errors()['password']" (input)="password.set($any($event.target).value)" />
        </qfb-field>
        <div class="h-1.5 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
          <div class="h-full origin-left rounded-full transition-transform duration-500" [class]="strength().color" [style.transform]="'scaleX(' + strength().ratio + ')'"></div>
        </div>

        <label class="flex items-start gap-3 text-sm text-ink-soft">
          <input type="checkbox" class="mt-1 size-4 accent-forest-700" [checked]="accepted()" (change)="accepted.set($any($event.target).checked)" />
          <span>Autorizo el tratamiento de mis datos según la <a routerLink="/privacidad" target="_blank" class="font-semibold text-terracotta-700 underline">política de privacidad</a> (Ley 1581 de 2012).</span>
        </label>
        @if (form.errors()['acceptPrivacyPolicy']) { <p class="field-error" role="alert">{{ form.errors()['acceptPrivacyPolicy'] }}</p> }

        <button type="submit" class="btn-primary w-full" [disabled]="busy()">{{ busy() ? 'Creando cuenta…' : 'Crear cuenta' }}</button>
      </form>
    </qfb-auth-shell>
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly rol = input<string>();
  protected readonly minLength = PASSWORD_MIN_LENGTH;
  protected readonly roleOptions: { value: SelfRole; title: string; text: string }[] = [
    { value: 'CUSTOMER', title: 'Reservar', text: 'Busco mesa en restaurantes' },
    { value: 'RESTAURANT_OWNER', title: 'Publicar', text: 'Tengo un restaurante' },
  ];
  protected readonly form = createFormErrors();
  protected readonly role = signal<SelfRole>('CUSTOMER');
  protected readonly fullName = signal('');
  protected readonly email = signal('');
  protected readonly phone = signal('');
  protected readonly password = signal('');
  protected readonly accepted = signal(false);
  protected readonly busy = signal(false);
  protected readonly formError = signal<string | null>(null);

  /** Indicador visual orientativo; la regla real la valida el esquema compartido. */
  protected readonly strength = computed(() => {
    const p = this.password();
    const score = [p.length >= PASSWORD_MIN_LENGTH, /[a-z]/i.test(p) && /\d/.test(p), /[^a-z0-9]/i.test(p), p.length >= 16].filter(Boolean).length;
    const colors = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-forest-500', 'bg-success'];
    return { ratio: score / 4, color: colors[score] ?? 'bg-danger' };
  });

  constructor() {
    queueMicrotask(() => {
      if (this.rol() === 'restaurante') this.role.set('RESTAURANT_OWNER');
    });
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.formError.set(null);
    const input = this.form.validate(registerSchema, {
      fullName: this.fullName(),
      email: this.email(),
      phone: this.phone(),
      password: this.password(),
      role: this.role(),
      acceptPrivacyPolicy: this.accepted(),
    });
    if (!input) return;
    this.busy.set(true);
    try {
      const session = await this.auth.register(input);
      await this.router.navigateByUrl(session.user.role === 'RESTAURANT_OWNER' ? '/panel' : '/restaurantes');
    } catch (e) {
      const error = toApiError(e);
      this.form.set(error.fieldErrors);
      this.formError.set(error.message);
    } finally {
      this.busy.set(false);
    }
  }
}
