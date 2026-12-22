import { Injectable } from '@nestjs/common';
import { MailError, Mailer } from '@nestjs/mail';
import { MailSender, PermanentDeliveryError, type EmailDraft } from '../domain/ports.js';
import { renderEmail } from './email-layout.js';

/** Adaptador sobre @nestjs/mail. Los reintentos los maneja el dispatcher. */
@Injectable()
export class NestMailSender extends MailSender {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(email: EmailDraft, idempotencyKey: string): Promise<void> {
    try {
      await this.mailer.send({
        to: email.to,
        subject: email.subject,
        html: renderEmail(email),
        idempotencyKey,
        retry: false,
      });
    } catch (error: unknown) {
      if (error instanceof MailError && error.permanent) throw new PermanentDeliveryError(error.message);
      throw error;
    }
  }
}
