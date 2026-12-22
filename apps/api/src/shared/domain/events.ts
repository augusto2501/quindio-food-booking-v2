/**
 * Evento de dominio: un hecho que ya ocurrió. Se publica después del commit,
 * así ningún módulo reacciona a algo que luego se revirtió.
 */
export interface DomainEvent {
  readonly name: string;
  readonly occurredAt: string;
}

/** Puerto para publicar eventos; lo implementa la infraestructura compartida. */
export abstract class DomainEventPublisher {
  abstract publishAfterCommit<E extends DomainEvent>(event: E): void;
}
