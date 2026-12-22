export interface EmailDraft {
  to: string;
  subject: string;
  heading: string;
  paragraphs: string[];
  action?: { label: string; url: string };
}

export class PermanentDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentDeliveryError';
  }
}

export abstract class MailSender {
  /** `idempotencyKey`: el mismo correo nunca se envía dos veces. */
  abstract send(email: EmailDraft, idempotencyKey: string): Promise<void>;
}

export type DeliveryStatus = 'SENT' | 'FAILED';

/** Registro de cada envío (trazabilidad): qué se envió, a quién, cuándo y con qué resultado. */
export abstract class NotificationLog {
  abstract alreadySent(idempotencyKey: string): Promise<boolean>;
  abstract record(entry: {
    idempotencyKey: string;
    template: string;
    recipientId: string;
    status: DeliveryStatus;
    attempts: number;
    error: string | null;
    at: Date;
  }): Promise<void>;
}
