import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailModule, SmtpTransport } from '@nestjs/mail';
import type { Env } from '../../shared/config/env.js';
import { Clock } from '../../shared/domain/clock.js';
import { IdentityModule } from '../identity/index.js';
import { NotificationDispatcher } from './application/notification-dispatcher.js';
import { NotificationListeners } from './application/notification.listeners.js';
import { MailSender, NotificationLog } from './domain/ports.js';
import { DrizzleNotificationLog } from './infrastructure/drizzle-notification.log.js';
import { NestMailSender } from './infrastructure/nest-mail.sender.js';

@Module({
  imports: [
    IdentityModule,
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const user = config.get('SMTP_USER', { infer: true });
        const pass = config.get('SMTP_PASSWORD', { infer: true });
        return {
          transport: new SmtpTransport({
            host: config.get('SMTP_HOST', { infer: true }),
            port: config.get('SMTP_PORT', { infer: true }),
            startTls: config.get('SMTP_STARTTLS', { infer: true }),
            auth: user && pass ? { user, pass } : undefined,
            pool: true,
          }),
          from: config.get('MAIL_FROM', { infer: true }),
          retry: false,
        };
      },
    }),
  ],
  providers: [
    NotificationListeners,
    {
      // Factoría explícita: el arreglo de esperas entre reintentos no es inyectable.
      provide: NotificationDispatcher,
      inject: [MailSender, NotificationLog, Clock],
      useFactory: (mail: MailSender, log: NotificationLog, clock: Clock) =>
        new NotificationDispatcher(mail, log, clock),
    },
    { provide: MailSender, useClass: NestMailSender },
    { provide: NotificationLog, useClass: DrizzleNotificationLog },
  ],
})
export class NotificationsModule {}
