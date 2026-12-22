import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { loginSchema } from '@qfb/contracts';
import { toApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/guards';
import { createFormErrors } from '../../shared/zod-form';
import { Field } from '../../shared/ui/field';
import { AuthShell } from './auth-shell';

@Component({
  selector: 'qfb-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AuthShell, Field],
  template: `
    <qfb-auth-shell kicker="Bienvenido de nuevo" quote="La mesa junto a la ventana te está esperando.">
      <h1 class="text-4xl">Ingresar</h1>
      <p class="mt-2 text-sm text-ink-soft">¿No tienes cuenta? <a routerLink="/registro" class="font-semibold text-terracotta-700 underline">Regístrate</a></p>

      <form class="mt-8 space-y-5" novalidate (submit)="submit($event)">
        @if (formError()) {
          <p class="rounded-2xl bg-terracotta-50 p-4 text-sm font-medium text-terracotta-700" role="alert">{{ formError() }}</p>
        }
        <qfb-field label="Correo" for="email" [error]="form.errors()['email']">
          <input id="email" name="email" type="email" class="field-input" autocomplete="username" required
            [attr.aria-invalid]="!!form.errors()['email']" [attr.aria-describedby]="form.errors()['email'] ? 'email-error' : null"
            (input)="email.set($any($event.target).value)" />
        </qfb-field>
        <qfb-field label="Contraseña" for="password" [error]="form.errors()['password']">
          <input id="password" name="password" type="password" class="field-input" autocomplete="current-password" required
            [attr.aria-invalid]="!!form.errors()['password']" (input)="password.set($any($event.target).value)" />
        </qfb-field>
        <button type="submit" class="btn-primary w-full" [disabled]="busy()">{{ busy() ? 'Ingresando…' : 'Ingresar' }}</button>
      </form>
    </qfb-auth-shell>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly volver = input<string>();
  protected readonly form = createFormErrors();
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.formError.set(null);
    const input = this.form.validate(loginSchema, { email: this.email(), password: this.password() });
    if (!input) return;
    this.busy.set(true);
    try {
      await this.auth.login(input);
      await this.router.navigateByUrl(safeReturnUrl(this.volver()));
    } catch (e) {
      // La API responde con un mensaje genérico: no revela si el correo existe.
      this.formError.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }
}
