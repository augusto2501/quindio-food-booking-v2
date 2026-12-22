import { Injectable } from '@nestjs/common';
import type { MenuItemView } from '@qfb/contracts';
import { Clock } from '../../../shared/domain/clock.js';
import { IdGenerator } from '../../../shared/domain/id-generator.js';
import { UnitOfWork } from '../../../shared/database/transaction-context.js';
import { assertCanAddItem, assertUniqueName, MenuItem, menuItemNotFound, type MenuItemDetails } from '../domain/menu-item.js';
import { MenuRepository, RestaurantRepository } from '../domain/ports.js';
import { restaurantNotFound } from '../domain/restaurant.js';
import type { Actor } from './restaurant-management.service.js';

function toView(item: MenuItem): MenuItemView {
  const { id, category, name, description, priceCop, photo, available } = item.snapshot();
  return { id, category, name, description, priceCop, photo, available };
}

/** Casos de uso de la carta: lectura pública y gestión por el dueño del restaurante. */
@Injectable()
export class MenuService {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly menu: MenuRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
  ) {}

  /** Carta pública: solo de restaurantes publicados; incluye los platos agotados, marcados. */
  async publicMenu(slug: string): Promise<MenuItemView[]> {
    const restaurant = await this.restaurants.findPublishedBySlug(slug);
    if (!restaurant) throw restaurantNotFound();
    return (await this.menu.listByRestaurant(restaurant.id)).map(toView);
  }

  async ownerMenu(actor: Actor, restaurantId: string): Promise<MenuItemView[]> {
    await this.assertManageable(actor, restaurantId);
    return (await this.menu.listByRestaurant(restaurantId)).map(toView);
  }

  add(actor: Actor, restaurantId: string, details: MenuItemDetails): Promise<MenuItemView> {
    return this.uow.run(async () => {
      await this.assertManageable(actor, restaurantId);
      const current = await this.menu.listByRestaurant(restaurantId);
      assertCanAddItem(current.length);
      assertUniqueName(current, details.name);
      const sameCategory = current.filter((i) => i.category === details.category);
      const position = Math.max(-1, ...sameCategory.map((i) => i.position)) + 1;
      const item = MenuItem.create({ id: this.ids.next(), restaurantId, details, position, now: this.clock.now() });
      await this.menu.insert(item);
      return toView(item);
    });
  }

  update(actor: Actor, restaurantId: string, itemId: string, details: MenuItemDetails): Promise<MenuItemView> {
    return this.uow.run(async () => {
      await this.assertManageable(actor, restaurantId);
      const current = await this.menu.listByRestaurant(restaurantId);
      const existing = current.find((i) => i.id === itemId);
      if (!existing) throw menuItemNotFound();
      assertUniqueName(current, details.name, itemId);
      const updated = existing.update(details, this.clock.now());
      await this.menu.update(updated);
      return toView(updated);
    });
  }

  async remove(actor: Actor, restaurantId: string, itemId: string): Promise<void> {
    await this.assertManageable(actor, restaurantId);
    if (!(await this.menu.delete(restaurantId, itemId))) throw menuItemNotFound();
  }

  private async assertManageable(actor: Actor, restaurantId: string): Promise<void> {
    const restaurant = await this.restaurants.findById(restaurantId);
    if (!restaurant) throw restaurantNotFound();
    restaurant.assertManageableBy(actor);
  }
}
