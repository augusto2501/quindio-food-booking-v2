import type {
  CoverPhoto,
  Cuisine,
  Municipality,
  OpeningPeriod,
  RestaurantStatus,
  Role,
} from '@qfb/contracts';
import { forbidden, notFound, ruleViolation } from '../../../shared/domain/domain-error.js';

export interface RestaurantProfile {
  name: string;
  description: string;
  municipality: Municipality;
  address: string;
  cuisine: Cuisine;
  phone: string;
  priceLevel: number;
  reservationMinutes: number;
  /** Clave del catálogo de fotos curadas; null = portada ilustrada por tipo de cocina. */
  coverPhoto: CoverPhoto | null;
}

export interface DiningTable {
  readonly id: string;
  readonly label: string;
  readonly capacity: number;
  readonly active: boolean;
}

export interface RestaurantProps {
  id: string;
  ownerId: string;
  slug: string;
  status: RestaurantStatus;
  profile: RestaurantProfile;
  openingHours: readonly OpeningPeriod[];
  tables: readonly DiningTable[];
  /** Concurrencia optimista: dos ediciones simultáneas no se pisan. */
  version: number;
  /** Lectura de las reseñas (suma y cantidad de estrellas); el agregado no la modifica. */
  rating: { sum: number; count: number };
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agregado Restaurante: sus mesas y su horario solo cambian a través de él,
 * así sus reglas (etiquetas únicas, requisitos para publicar) se cumplen
 * siempre. Inmutable: cada operación devuelve un restaurante nuevo.
 */
export class Restaurant {
  private constructor(private readonly props: Readonly<RestaurantProps>) {}

  static restore(props: RestaurantProps): Restaurant {
    return new Restaurant(props);
  }

  static create(input: { id: string; ownerId: string; slug: string; profile: RestaurantProfile; now: Date }): Restaurant {
    return new Restaurant({
      id: input.id,
      ownerId: input.ownerId,
      slug: input.slug,
      status: 'DRAFT',
      profile: input.profile,
      openingHours: [],
      tables: [],
      version: 1,
      rating: { sum: 0, count: 0 },
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get id(): string { return this.props.id; }
  get ownerId(): string { return this.props.ownerId; }
  get slug(): string { return this.props.slug; }
  get status(): RestaurantStatus { return this.props.status; }
  get profile(): RestaurantProfile { return this.props.profile; }
  get openingHours(): readonly OpeningPeriod[] { return this.props.openingHours; }
  get tables(): readonly DiningTable[] { return this.props.tables; }
  get version(): number { return this.props.version; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get isPublished(): boolean { return this.props.status === 'PUBLISHED'; }
  /** Promedio con un decimal; null si todavía no hay reseñas. */
  get rating(): { average: number; count: number } | null {
    const { sum, count } = this.props.rating;
    return count === 0 ? null : { average: Math.round((sum / count) * 10) / 10, count };
  }

  get activeTables(): DiningTable[] {
    return this.props.tables.filter((t) => t.active);
  }

  get maxPartySize(): number {
    return Math.max(0, ...this.activeTables.map((t) => t.capacity));
  }

  snapshot(): Readonly<RestaurantProps> {
    return this.props;
  }

  /** Solo su dueño (o un administrador) puede gestionarlo. */
  assertManageableBy(actor: { id: string; role: Role }): void {
    if (actor.role === 'ADMIN') return;
    if (actor.role !== 'RESTAURANT_OWNER' || actor.id !== this.props.ownerId) {
      // 404 y no 403: no se revela que el restaurante existe.
      throw notFound('RESTAURANT_NOT_FOUND', 'Restaurante no encontrado');
    }
  }

  updateProfile(profile: RestaurantProfile, now: Date): Restaurant {
    return this.with({ profile }, now);
  }

  setOpeningHours(periods: readonly OpeningPeriod[], now: Date): Restaurant {
    const sorted = [...periods].sort((a, b) => a.weekday - b.weekday);
    const next = this.with({ openingHours: sorted }, now);
    assertStillPublishable(next);
    return next;
  }

  addTable(table: DiningTable, now: Date): Restaurant {
    this.assertUniqueLabel(table.label);
    return this.with({ tables: [...this.props.tables, table] }, now);
  }

  updateTable(tableId: string, changes: Omit<DiningTable, 'id'>, now: Date): Restaurant {
    if (!this.props.tables.some((t) => t.id === tableId)) {
      throw notFound('TABLE_NOT_FOUND', 'Mesa no encontrada');
    }
    this.assertUniqueLabel(changes.label, tableId);
    const tables = this.props.tables.map((t) => (t.id === tableId ? { ...changes, id: tableId } : t));
    const next = this.with({ tables }, now);
    assertStillPublishable(next);
    return next;
  }

  /** Un restaurante solo se publica con la información completa para reservar. */
  publish(now: Date): Restaurant {
    const missing = this.missingForPublication();
    if (missing.length > 0) {
      throw ruleViolation('RESTAURANT_INCOMPLETE', `Para publicar falta: ${missing.join(', ')}`);
    }
    return this.with({ status: 'PUBLISHED' }, now);
  }

  unpublish(now: Date): Restaurant {
    return this.with({ status: 'DRAFT' }, now);
  }

  missingForPublication(): string[] {
    const missing: string[] = [];
    if (this.props.openingHours.length === 0) missing.push('al menos un día de atención');
    if (this.activeTables.length === 0) missing.push('al menos una mesa activa');
    return missing;
  }

  private assertUniqueLabel(label: string, exceptId?: string): void {
    const normalized = label.trim().toLowerCase();
    if (this.props.tables.some((t) => t.id !== exceptId && t.label.trim().toLowerCase() === normalized)) {
      throw ruleViolation('TABLE_LABEL_TAKEN', `Ya existe una mesa llamada "${label}"`);
    }
  }

  private with(changes: Partial<RestaurantProps>, now: Date): Restaurant {
    return new Restaurant({ ...this.props, ...changes, updatedAt: now });
  }
}

export const restaurantNotFound = () => notFound('RESTAURANT_NOT_FOUND', 'Restaurante no encontrado');
export const onlyOwnersCreate = () =>
  forbidden('ONLY_OWNERS_CREATE_RESTAURANTS', 'Solo las cuentas de restaurante pueden registrar restaurantes');

/** Un restaurante publicado no puede quedar sin horario o sin mesas activas. */
function assertStillPublishable(restaurant: Restaurant): void {
  if (restaurant.isPublished && restaurant.missingForPublication().length > 0) {
    throw ruleViolation(
      'RESTAURANT_WOULD_BE_INCOMPLETE',
      'Un restaurante publicado debe conservar al menos una mesa activa y un día de atención. Despublícalo primero.',
    );
  }
}
