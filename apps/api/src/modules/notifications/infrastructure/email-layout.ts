import { html, type SafeHtml } from '@nestjs/mail';
import type { EmailDraft } from '../domain/ports.js';

/**
 * Maqueta del correo con la identidad visual de la web. `html` escapa cada
 * valor interpolado: un nombre como `<script>` llega como texto, nunca como HTML.
 */
export const renderEmail = (email: EmailDraft): SafeHtml =>
  html`<!doctype html>
    <html lang="es">
      <body style="margin:0;padding:32px 16px;background:#f5efe4;font-family:Georgia,'Times New Roman',serif;color:#2a1f17">
        <table role="presentation" width="100%" style="max-width:580px;margin:0 auto;background:#fffaf2;border-radius:4px;overflow:hidden;border:1px solid #e6d9c2">
          <tr>
            <td style="padding:22px 32px;background:#1f3a2d;color:#f5efe4;font-size:13px;letter-spacing:3px;text-transform:uppercase">
              Quindío <span style="color:#d9a441">·</span> Food Booking
            </td>
          </tr>
          <tr>
            <td style="padding:32px">
              <h1 style="margin:0 0 18px;font-size:26px;font-weight:normal;color:#1f3a2d">${email.heading}</h1>
              ${email.paragraphs.map(
                (p) => html`<p style="margin:0 0 12px;font-size:16px;line-height:1.6;font-family:Arial,sans-serif">${p}</p>`,
              )}
              ${email.action
                ? html`<p style="margin:26px 0 10px">
                      <a href="${email.action.url}" style="display:inline-block;padding:13px 24px;background:#b4532a;color:#fffaf2;text-decoration:none;border-radius:2px;font-family:Arial,sans-serif;font-size:15px">${email.action.label}</a>
                    </p>
                    <p style="margin:0;font-size:12px;color:#7d6b57;font-family:Arial,sans-serif;word-break:break-all">
                      Si el botón no funciona, copia este enlace: ${email.action.url}
                    </p>`
                : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;border-top:1px solid #e6d9c2;font-size:12px;color:#7d6b57;font-family:Arial,sans-serif">
              Correo automático de Quindío Food Booking. Tratamos tus datos según la Ley 1581 de 2012.
            </td>
          </tr>
        </table>
      </body>
    </html>`;
