/**
 * Categorías de error del dominio. La capa HTTP las traduce a códigos de
 * estado; el dominio no sabe nada de HTTP.
 */
export type DomainErrorKind =
  | 'validation'
  | 'not_found'
  | 'conflict'
  | 'forbidden'
  | 'unauthorized'
  | 'rule_violation'
  | 'too_many_attempts';

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    /** Código estable para el cliente, p. ej. `RESERVATION_SLOT_TAKEN`. */
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const notFound = (code: string, message: string) => new DomainError('not_found', code, message);
export const conflict = (code: string, message: string) => new DomainError('conflict', code, message);
export const forbidden = (code: string, message: string) => new DomainError('forbidden', code, message);
export const ruleViolation = (code: string, message: string) =>
  new DomainError('rule_violation', code, message);
