import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TransactionContext } from '../database/transaction-context.js';
import { DomainEventPublisher, type DomainEvent } from './events.js';

/**
 * Publica eventos de dominio en el bus en memoria (EventEmitter2) solo
 * después del commit. Los suscriptores corren de forma asíncrona: un fallo en
 * notificaciones no revierte una reserva ya guardada.
 */
@Injectable()
export class InProcessEventPublisher extends DomainEventPublisher {
  private readonly logger = new Logger(InProcessEventPublisher.name);

  constructor(
    private readonly emitter: EventEmitter2,
    private readonly tx: TransactionContext,
  ) {
    super();
  }

  publishAfterCommit<E extends DomainEvent>(event: E): void {
    this.tx.afterCommit(() => {
      this.emitter.emitAsync(event.name, event).catch((error: unknown) => {
        this.logger.error({ msg: 'Falló un suscriptor de evento', event: event.name, error });
      });
    });
  }
}
