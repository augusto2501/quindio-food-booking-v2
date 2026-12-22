import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable } from '@nestjs/common';
import { DATABASE, type Database } from './database.tokens.js';

/** Unidad de trabajo: lo que pasa dentro de `run()` se guarda todo o nada. */
export abstract class UnitOfWork {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
  abstract afterCommit(hook: () => void): void;
}

interface Scope {
  tx: Database;
  afterCommit: (() => void)[];
}

/**
 * Transacción "ambiental" con AsyncLocalStorage: dentro de `run()`, `db`
 * devuelve la transacción abierta y los repositorios participan sin recibirla
 * como parámetro. Un `run()` anidado se une a la transacción de fuera.
 */
@Injectable()
export class TransactionContext extends UnitOfWork {
  private readonly storage = new AsyncLocalStorage<Scope>();

  constructor(@Inject(DATABASE) private readonly root: Database) {
    super();
  }

  get db(): Database {
    return this.storage.getStore()?.tx ?? this.root;
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.storage.getStore()) return work();
    const afterCommit: (() => void)[] = [];
    const result = await this.root.transaction((tx) =>
      this.storage.run({ tx: tx as unknown as Database, afterCommit }, work),
    );
    for (const hook of afterCommit) hook();
    return result;
  }

  /** Corre después del commit (nunca si hay rollback). Fuera de una transacción, de inmediato. */
  afterCommit(hook: () => void): void {
    const scope = this.storage.getStore();
    if (scope) scope.afterCommit.push(hook);
    else hook();
  }
}

/** Para tests de dominio sin base de datos. */
export class InMemoryUnitOfWork extends UnitOfWork {
  async run<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
  afterCommit(hook: () => void): void {
    hook();
  }
}
