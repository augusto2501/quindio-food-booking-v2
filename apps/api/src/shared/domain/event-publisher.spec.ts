import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it } from 'vitest';
import type { TransactionContext } from '../database/transaction-context.js';
import { InProcessEventPublisher } from './event-publisher.js';

/** Contexto de transacción falso: ejecuta el "después del commit" de inmediato. */
const immediateTx = { afterCommit: (fn: () => void) => fn() } as unknown as TransactionContext;
const event = { name: 'prueba.evento', occurredAt: '2026-12-21T00:00:00.000Z' };

describe('InProcessEventPublisher', () => {
  it('al apagarse espera a los suscriptores que siguen corriendo', async () => {
    const emitter = new EventEmitter2();
    let finished = false;
    emitter.on(event.name, async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      finished = true;
    });
    const publisher = new InProcessEventPublisher(emitter, immediateTx);

    publisher.publishAfterCommit(event);
    expect(finished).toBe(false);
    await publisher.beforeApplicationShutdown();

    expect(finished).toBe(true);
  });

  it('no se queda colgado si un suscriptor nunca termina', async () => {
    const emitter = new EventEmitter2();
    emitter.on(event.name, () => new Promise(() => undefined));
    const publisher = new InProcessEventPublisher(emitter, immediateTx);

    publisher.publishAfterCommit(event);
    const started = Date.now();
    await publisher.drain(50);

    expect(Date.now() - started).toBeLessThan(1000);
  });
});
