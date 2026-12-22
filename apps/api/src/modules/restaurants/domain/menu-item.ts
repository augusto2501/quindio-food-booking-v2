import { MENU_MAX_ITEMS, type DishPhoto, type MenuCategory } from '@qfb/contracts';
import { notFound, ruleViolation } from '../../../shared/domain/domain-error.js';

export interface MenuItemDetails {
  category: MenuCategory;
  name: string;
  description: string;
  priceCop: number;
  photo: DishPhoto | null;
  available: boolean;
}

export interface MenuItemProps extends MenuItemDetails {
  id: string;
  restaurantId: string;
  /** Orden dentro de su categoría: los platos nuevos van al final. */
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Plato de la carta. Es un agregado aparte del restaurante: editar la carta
 * no compite (por versión) con quien edita el perfil o las mesas, y la ficha
 * del restaurante no carga la carta entera cada vez. Inmutable.
 */
export class MenuItem {
  private constructor(private readonly props: Readonly<MenuItemProps>) {}

  static restore(props: MenuItemProps): MenuItem {
    return new MenuItem(props);
  }

  static create(input: { id: string; restaurantId: string; details: MenuItemDetails; position: number; now: Date }): MenuItem {
    return new MenuItem({
      id: input.id,
      restaurantId: input.restaurantId,
      ...input.details,
      position: input.position,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get id(): string { return this.props.id; }
  get restaurantId(): string { return this.props.restaurantId; }
  get name(): string { return this.props.name; }
  get category(): MenuCategory { return this.props.category; }
  get position(): number { return this.props.position; }

  snapshot(): Readonly<MenuItemProps> {
    return this.props;
  }

  update(details: MenuItemDetails, now: Date): MenuItem {
    return new MenuItem({ ...this.props, ...details, updatedAt: now });
  }
}

/** Reglas de la carta completa de un restaurante (no de un plato suelto). */
export function assertCanAddItem(currentCount: number): void {
  if (currentCount >= MENU_MAX_ITEMS) {
    throw ruleViolation('MENU_FULL', `La carta admite como máximo ${MENU_MAX_ITEMS} platos`);
  }
}

export function assertUniqueName(menu: readonly MenuItem[], name: string, exceptId?: string): void {
  const normalized = name.trim().toLocaleLowerCase('es');
  if (menu.some((item) => item.id !== exceptId && item.name.trim().toLocaleLowerCase('es') === normalized)) {
    throw ruleViolation('MENU_ITEM_DUPLICATED', 'Ya hay un plato con ese nombre en la carta');
  }
}

export const menuItemNotFound = () => notFound('MENU_ITEM_NOT_FOUND', 'Plato no encontrado');
