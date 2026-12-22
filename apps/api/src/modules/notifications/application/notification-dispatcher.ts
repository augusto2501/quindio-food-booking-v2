import { Logger } from '@nestjs/common';
import { Clock } from '../../../shared/domain/clock.js';
import { MailSender, NotificationLog, PermanentDeliveryError, type EmailDraft } from '../domain/ports.js';

export const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [0, 2_000, 10_000];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Envía un correo con reintentos y espera creciente, deja constancia del
 * resultado y nunca envía dos veces lo mismo (clave de idempotencia).
 */
/** Se construye con una factoría en el módulo (las esperas no son inyectables). */
export class NotificationDispatcher {
  private readonly logger = new Logger(NotificationDispatcher.name);

  constructor(
    private readonly mail: MailSender,
    private readonly log: NotificationLog,
    private readonly clock: Clock,
    private readonly backoff: readonly number[] = BACKOFF_MS,
  ) {}

  async dispatch(input: { key: string; template: string; recipientId: string; email: EmailDraft }): Promise<void> {
    if (await this.log.alreadySent(input.key)) return;

    let lastError = '';
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await wait(this.backoff[attempt - 1] ?? 0);
      try {
        await this.mail.send(input.email, input.key);
        await this.record(input, 'SENT', attempt, null);
        return;
      } catch (error: unknown) {
        lastError = error instanceof Error ? error.message : 'error desconocido';
        if (error instanceof PermanentDeliveryError) {
          await this.record(input, 'FAILED', attempt, lastError);
          return;
        }
      }
    }
    this.logger.error({ msg: 'No se pudo enviar el correo', template: input.template, recipientId: input.recipientId });
    await this.record(input, 'FAILED', MAX_ATTEMPTS, lastError);
  }

  private record(
    input: { key: string; template: string; recipientId: string },
    status: 'SENT' | 'FAILED',
    attempts: number,
    error: string | null,
  ): Promise<void> {
    return this.log.record({
      idempotencyKey: input.key,
      template: input.template,
      recipientId: input.recipientId,
      status,
      attempts,
      // Se guarda el error técnico recortado; nunca el contenido del correo.
      error: error?.slice(0, 300) ?? null,
      at: this.clock.now(),
    });
  }
}
