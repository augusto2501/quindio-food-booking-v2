import { randomUUID } from 'node:crypto';

/** Puerto de identificadores: el dominio no depende de cómo se generan. */
export abstract class IdGenerator {
  abstract next(): string;
}

/** UUID v4 aleatorios (no revelan orden ni cantidad de registros). */
export class RandomUuidGenerator extends IdGenerator {
  next(): string {
    return randomUUID();
  }
}

/** Para tests: ids predecibles. */
export class SequentialIdGenerator extends IdGenerator {
  private counter = 0;
  next(): string {
    this.counter += 1;
    return `00000000-0000-4000-8000-${String(this.counter).padStart(12, '0')}`;
  }
}
