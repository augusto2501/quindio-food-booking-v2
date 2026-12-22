export interface CandidateTable {
  id: string;
  label: string;
  capacity: number;
}

/**
 * Patrón Strategy: cómo escoger mesa entre las libres. Cambiar la política
 * (p. ej. agrupar mesas) no toca el resto del caso de uso.
 */
export abstract class TableAssignmentStrategy {
  /** Ordena las mesas libres de mejor a peor opción para el grupo. */
  abstract rank(free: readonly CandidateTable[], partySize: number): CandidateTable[];
}

/**
 * Mejor ajuste: la mesa más pequeña donde cabe el grupo. Así una pareja no
 * ocupa la mesa de ocho y quedan mesas grandes para grupos grandes.
 */
export class BestFitTableStrategy extends TableAssignmentStrategy {
  rank(free: readonly CandidateTable[], partySize: number): CandidateTable[] {
    return free
      .filter((t) => t.capacity >= partySize)
      .sort((a, b) => a.capacity - b.capacity || a.label.localeCompare(b.label, 'es'));
  }
}
