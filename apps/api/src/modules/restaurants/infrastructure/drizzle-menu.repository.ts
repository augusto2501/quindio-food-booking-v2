import { Injectable } from '@nestjs/common';
import { MENU_CATEGORIES } from '@qfb/contracts';
import { and, asc, eq } from 'drizzle-orm';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { MenuItem } from '../domain/menu-item.js';
import { MenuRepository } from '../domain/ports.js';
import { menuItems } from './restaurants.schema.js';

const categoryOrder = (category: string) => MENU_CATEGORIES.indexOf(category as (typeof MENU_CATEGORIES)[number]);

@Injectable()
export class DrizzleMenuRepository extends MenuRepository {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async listByRestaurant(restaurantId: string): Promise<MenuItem[]> {
    const rows = await this.tx.db
      .select()
      .from(menuItems)
      .where(eq(menuItems.restaurantId, restaurantId))
      .orderBy(asc(menuItems.position), asc(menuItems.name));
    // El orden de las categorías es el del catálogo, no el alfabético.
    return rows
      .sort((a, b) => categoryOrder(a.category) - categoryOrder(b.category) || a.position - b.position)
      .map((row) => MenuItem.restore(row));
  }

  async insert(item: MenuItem): Promise<void> {
    await this.tx.db.insert(menuItems).values({ ...item.snapshot() });
  }

  async update(item: MenuItem): Promise<void> {
    const { id, restaurantId, createdAt: _createdAt, ...changes } = item.snapshot();
    await this.tx.db
      .update(menuItems)
      .set(changes)
      .where(and(eq(menuItems.id, id), eq(menuItems.restaurantId, restaurantId)));
  }

  async delete(restaurantId: string, itemId: string): Promise<boolean> {
    const deleted = await this.tx.db
      .delete(menuItems)
      .where(and(eq(menuItems.id, itemId), eq(menuItems.restaurantId, restaurantId)))
      .returning({ id: menuItems.id });
    return deleted.length > 0;
  }
}
