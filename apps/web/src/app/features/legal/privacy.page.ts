import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PRIVACY_POLICY_VERSION } from '@qfb/contracts';

@Component({
  selector: 'qfb-privacy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="mx-auto max-w-3xl px-5 py-14 leading-relaxed lg:px-8">
      <p class="eyebrow">Versión {{ version }}</p>
      <h1 class="mt-3 text-5xl">Política de tratamiento de datos</h1>
      <p class="mt-6 text-lg text-ink-soft">En cumplimiento de la Ley 1581 de 2012 y el Decreto 1377 de 2013.</p>
      <div class="mt-10 space-y-8 text-ink">
        <section>
          <h2 class="text-2xl">Qué datos tratamos</h2>
          <p class="mt-2">Nombre, correo, celular y el historial de tus reservas. No pedimos documentos de identidad ni datos de pago.</p>
        </section>
        <section>
          <h2 class="text-2xl">Para qué</h2>
          <p class="mt-2">Gestionar tus reservas, enviarte confirmaciones y permitir que el restaurante te contacte por una reserva. El restaurante solo ve el nombre y el celular de quien reservó en su local.</p>
        </section>
        <section>
          <h2 class="text-2xl">Tus derechos</h2>
          <p class="mt-2">Conocer, actualizar, rectificar y solicitar la supresión de tus datos, y revocar esta autorización, escribiendo al correo de contacto de la plataforma.</p>
        </section>
        <section>
          <h2 class="text-2xl">Seguridad</h2>
          <p class="mt-2">Las contraseñas se guardan cifradas con Argon2id; las sesiones usan cookies protegidas y tokens de corta duración. Registramos la fecha y versión de esta política que aceptaste.</p>
        </section>
      </div>
    </article>
  `,
})
export class PrivacyPage {
  protected readonly version = PRIVACY_POLICY_VERSION;
}
