import { describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/domain/clock.js';
import { MailSender, NotificationLog, PermanentDeliveryError, type EmailDraft } from '../domain/ports.js';
import { NotificationDispatcher } from './notification-dispatcher.js';

class FlakyMail extends MailSender {
  sent = 0;
  calls = 0;
  constructor(private readonly failures: number, private readonly permanent = false) { super(); }
  async send() {
    this.calls += 1;
    if (this.calls <= this.failures) throw this.permanent ? new PermanentDeliveryError('buzón inexistente') : new Error('SMTP caído');
    this.sent += 1;
  }
}

class MemoryLog extends NotificationLog {
  readonly entries: Parameters<NotificationLog['record']>[0][] = [];
  async alreadySent(key: string) { return this.entries.some((e) => e.idempotencyKey === key && e.status === 'SENT'); }
  async record(entry: Parameters<NotificationLog['record']>[0]) { this.entries.push(entry); }
}

const email: EmailDraft = { to: 'ana@ejemplo.com', subject: 'Hola', heading: 'Hola', paragraphs: ['Texto'] };
const input = { key: 'welcome:1', template: 'welcome', recipientId: 'u1', email };
const noWait = [0, 0, 0];

describe('NotificationDispatcher', () => {
  it('reintenta fallos temporales y registra el envío', async () => {
    const mail = new FlakyMail(2);
    const log = new MemoryLog();
    await new NotificationDispatcher(mail, log, new FixedClock(new Date()), noWait).dispatch(input);
    expect(mail.sent).toBe(1);
    expect(log.entries.at(-1)).toMatchObject({ status: 'SENT', attempts: 3 });
  });

  it('no reintenta errores permanentes', async () => {
    const mail = new FlakyMail(5, true);
    const log = new MemoryLog();
    await new NotificationDispatcher(mail, log, new FixedClock(new Date()), noWait).dispatch(input);
    expect(mail.calls).toBe(1);
    expect(log.entries.at(-1)).toMatchObject({ status: 'FAILED', attempts: 1 });
  });

  it('registra la falla tras agotar los intentos, sin lanzar', async () => {
    const log = new MemoryLog();
    await new NotificationDispatcher(new FlakyMail(9), log, new FixedClock(new Date()), noWait).dispatch(input);
    expect(log.entries.at(-1)).toMatchObject({ status: 'FAILED', attempts: 3, error: 'SMTP caído' });
  });

  it('nunca envía dos veces el mismo correo', async () => {
    const mail = new FlakyMail(0);
    const dispatcher = new NotificationDispatcher(mail, new MemoryLog(), new FixedClock(new Date()), noWait);
    await dispatcher.dispatch(input);
    await dispatcher.dispatch(input);
    expect(mail.sent).toBe(1);
  });
});
