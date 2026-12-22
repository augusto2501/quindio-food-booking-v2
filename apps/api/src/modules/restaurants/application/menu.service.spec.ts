import { MENU_MAX_ITEMS, type Page, type RestaurantSearch } from '@qfb/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/domain/clock.js';
import { SequentialIdGenerator } from '../../../shared/domain/id-generator.js';
import { InMemoryUnitOfWork } from '../../../shared/database/transaction-context.js';
import type { MenuItem, MenuItemDetails } from '../domain/menu-item.js';
import { MenuRepository, RestaurantRepository } from '../domain/ports.js';
import { Restaurant } from '../domain/restaurant.js';
import { MenuService } from './menu.service.js';

const now = new Date('2026-12-21T15:00:00Z');
const owner = { id: 'owner-1', role: 'RESTAURANT_OWNER' as const };
const stranger = { id: 'owner-2', role: 'RESTAURANT_OWNER' as const };

const restaurant = Restaurant.create({
  id: 'r1',
  ownerId: owner.id,
  slug: 'fonda-del-cafetal-salento',
  now,
  profile: {
    name: 'Fonda del Cafetal',
    description: 'Cocina típica quindiana con ingredientes de fincas vecinas y vista al valle.',
    municipality: 'Salento',
    address: 'Calle Real # 4-20',
    cuisine: 'Típica paisa',
    phone: '3105551234',
    priceLevel: 2,
    reservationMinutes: 90,
    coverPhoto: null,
  },
});

class OneRestaurant extends RestaurantRepository {
  published = false;
  async findById(id: string) { return id === restaurant.id ? restaurant : null; }
  async findByIds(ids: readonly string[]) { return ids.includes(restaurant.id) ? [restaurant] : []; }
  async findPublishedBySlug(slug: string) { return this.published && slug === restaurant.slug ? restaurant : null; }
  async listByOwner() { return [restaurant]; }
  async searchPublished(_query: RestaurantSearch): Promise<Page<Restaurant>> { return { items: [], page: 1, pageSize: 20, total: 0 }; }
  async countPublishedByMunicipality() { return []; }
  async adjustRating() {}
  async slugExists() { return false; }
  async insert() {}
  async update() {}
}

class InMemoryMenu extends MenuRepository {
  readonly rows = new Map<string, MenuItem>();
  async listByRestaurant(restaurantId: string) {
    return [...this.rows.values()].filter((i) => i.restaurantId === restaurantId);
  }
  async insert(item: MenuItem) { this.rows.set(item.id, item); }
  async update(item: MenuItem) { this.rows.set(item.id, item); }
  async delete(restaurantId: string, itemId: string) {
    const item = this.rows.get(itemId);
    return item?.restaurantId === restaurantId ? this.rows.delete(itemId) : false;
  }
}

const dish = (overrides: Partial<MenuItemDetails> = {}): MenuItemDetails => ({
  category: 'Platos fuertes',
  name: 'Bandeja paisa',
  description: 'Fríjoles, chicharrón, chorizo, arroz, huevo, maduro y arepa.',
  priceCop: 38000,
  photo: 'bandeja-paisa',
  available: true,
  ...overrides,
});

describe('MenuService', () => {
  let restaurants: OneRestaurant;
  let menu: InMemoryMenu;
  let service: MenuService;

  beforeEach(() => {
    restaurants = new OneRestaurant();
    menu = new InMemoryMenu();
    service = new MenuService(restaurants, menu, new SequentialIdGenerator(), new FixedClock(now), new InMemoryUnitOfWork());
  });

  it('el dueño agrega platos y cada categoría los ordena por llegada', async () => {
    await service.add(owner, 'r1', dish());
    await service.add(owner, 'r1', dish({ name: 'Trucha al ajillo', priceCop: 34000 }));
    const [first, second] = [...menu.rows.values()];

    expect(first?.position).toBe(0);
    expect(second?.position).toBe(1);
  });

  it('no admite dos platos con el mismo nombre, sin importar mayúsculas', async () => {
    await service.add(owner, 'r1', dish());
    await expect(service.add(owner, 'r1', dish({ name: 'BANDEJA PAISA' }))).rejects.toMatchObject({ code: 'MENU_ITEM_DUPLICATED' });
  });

  it('respeta el límite de platos de la carta', async () => {
    for (let i = 0; i < MENU_MAX_ITEMS; i++) await service.add(owner, 'r1', dish({ name: `Plato ${i}` }));
    await expect(service.add(owner, 'r1', dish({ name: 'Uno más' }))).rejects.toMatchObject({ code: 'MENU_FULL' });
  });

  it('otro dueño no puede ver ni tocar la carta (responde como si no existiera)', async () => {
    const created = await service.add(owner, 'r1', dish());
    await expect(service.ownerMenu(stranger, 'r1')).rejects.toMatchObject({ code: 'RESTAURANT_NOT_FOUND' });
    await expect(service.remove(stranger, 'r1', created.id)).rejects.toMatchObject({ code: 'RESTAURANT_NOT_FOUND' });
    expect(menu.rows.size).toBe(1);
  });

  it('marcar un plato como agotado lo sigue mostrando en la carta pública', async () => {
    const created = await service.add(owner, 'r1', dish());
    await service.update(owner, 'r1', created.id, dish({ available: false }));
    restaurants.published = true;

    const publicMenu = await service.publicMenu('fonda-del-cafetal-salento');
    expect(publicMenu).toEqual([expect.objectContaining({ name: 'Bandeja paisa', available: false, priceCop: 38000 })]);
  });

  it('la carta de un restaurante sin publicar no es pública', async () => {
    await service.add(owner, 'r1', dish());
    await expect(service.publicMenu('fonda-del-cafetal-salento')).rejects.toMatchObject({ code: 'RESTAURANT_NOT_FOUND' });
  });

  it('borrar un plato inexistente responde 404', async () => {
    await expect(service.remove(owner, 'r1', 'no-existe')).rejects.toMatchObject({ code: 'MENU_ITEM_NOT_FOUND' });
  });
});
