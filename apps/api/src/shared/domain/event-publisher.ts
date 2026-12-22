import { Injectable, Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TransactionContext } from '../database/transaction-context.js';
import { DomainEventPublisher, type DomainEvent } from './events.js';

/** Tiempo máximo que el apagado espera a los suscriptores pendientes. */
const DRAIN_TIMEOUT_MS = 10_000;

/**
 * Publica eventos de dominio en el bus en memoria (EventEmitter2) solo
 * después del commit. Los suscriptores corren de forma asíncrona: un fallo en
 * notificaciones no revierte una reserva ya guardada.
 *
 * Al apagarse espera a los suscriptores que siguen corriendo (con un límite),
 * antes de que se cierre la conexión a la base: así un reinicio no corta a
 * mitad el envío de un correo.
 */
@Injectable()
export class InProcessEventPublisher extends DomainEventPublisher implements BeforeApplicationShutdown {
  private readonly logger = new Logger(InProcessEventPublisher.name);
  private readonly pending = new Set<Promise<unknown>>();

  constructor(
    private readonly emitter: EventEmitter2,
    private readonly tx: TransactionContext,
  ) {
    super();
  }

  publishAfterCommit<E extends DomainEvent>(event: E): void {
    this.tx.afterCommit(() => {
      const delivery = this.emitter
        .emitAsync(event.name, event)
        .catch((error: unknown) => {
          this.logger.error({ msg: 'Falló un suscriptor de evento', event: event.name, error });
        })
        .finally(() => this.pending.delete(delivery));
      this.pending.add(delivery);
    });
  }

  /** Espera a que terminen los suscriptores en curso (útil en apagados y scripts). */
  async drain(timeoutMs = DRAIN_TIMEOUT_MS): Promise<void> {
    if (this.pending.size === 0) return;
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    });
    const result = await Promise.race([Promise.allSettled(this.pending), timeout]);
    clearTimeout(timer);
    if (result === 'timeout') {
      this.logger.warn({ msg: 'Apagado con suscriptores de eventos sin terminar', pending: this.pending.size });
    }
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.drain();
  }
}
