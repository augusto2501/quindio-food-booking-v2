/**
 * Carga los datos de demostración: restaurantes, dueños, clientes, historial
 * de reservas con reseñas verificadas y experiencias próximas.
 *
 * Es una raíz de composición, como main.ts: arranca el contexto de Nest sin
 * servidor HTTP y usa los mismos casos de uso que la API, así los datos
 * cumplen todas las reglas del dominio. Es idempotente: si un usuario o un
 * restaurante ya existe, lo actualiza en lugar de duplicarlo.
 *
 * Uso: docker compose --profile demo run --rm seed-demo
 */
import { readFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { OwnerRestaurant } from '@qfb/contracts';
import { AppModule } from '../app.module.js';
import { AuthService } from '../modules/identity/application/auth.service.js';
import { UserRepository } from '../modules/identity/domain/ports.js';
import { RestaurantManagementService, type Actor } from '../modules/restaurants/application/restaurant-management.service.js';
import { MenuService } from '../modules/restaurants/application/menu.service.js';
import { ReservationsService } from '../modules/reservations/application/reservations.service.js';
import {
  DEMO_CUSTOMER,
  DEMO_EMAIL_DOMAIN,
  DEMO_OWNERS,
  DEMO_RESTAURANTS,
  type DemoRestaurant,
} from './demo-data.js';
import { DEMO_GUESTS } from './demo-history.js';
import { seedExperiences, seedHistory } from './seed-history.js';

const logger = new Logger('SeedDemo');
const MIN_PASSWORD_LENGTH = 12;

function demoPassword(): string {
  const file = process.env.DEMO_PASSWORD_FILE;
  const password = file ? readFileSync(file, 'utf8').trim() : (process.env.DEMO_PASSWORD ?? '');
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`DEMO_PASSWORD(_FILE) debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
  }
  return password;
}

/** Fecha local de Colombia (YYYY-MM-DD) dentro de `days` días. */
function colombianDate(days: number): string {
  const offsetMs = -5 * 60 * 60 * 1000;
  return new Date(Date.now() + offsetMs + days * 86_400_000).toISOString().slice(0, 10);
}

async function main(): Promise<void> {
  const password = demoPassword();
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  try {
    const auth = app.get(AuthService);
    const users = app.get(UserRepository);
    const management = app.get(RestaurantManagementService);
    const reservations = app.get(ReservationsService);
    const menus = app.get(MenuService);

    async function ensureUser(key: string, fullName: string, phone: string, role: 'CUSTOMER' | 'RESTAURANT_OWNER'): Promise<Actor> {
      const email = `${key}@${DEMO_EMAIL_DOMAIN}`;
      const existing = await users.findByEmail(email);
      if (existing) return { id: existing.id, role };
      const session = await auth.register({ fullName, email, password, phone, role });
      logger.log(`Usuario creado: ${email}`);
      return { id: session.user.id, role };
    }

    async function ensureRestaurant(owner: Actor, data: DemoRestaurant): Promise<OwnerRestaurant> {
      const { owner: _owner, openingHours, tables, menu, ...profile } = data;
      const mine = await management.listMine(owner);
      let restaurant = mine.find((r) => r.name === data.name);
      restaurant = restaurant
        ? await management.updateProfile(owner, restaurant.id, profile)
        : await management.create(owner, profile);
      restaurant = await management.setOpeningHours(owner, restaurant.id, openingHours);
      for (const table of tables) {
        const existingTables: OwnerRestaurant['tables'] = restaurant.tables;
        const current = existingTables.find((t) => t.label.toLowerCase() === table.label.toLowerCase());
        restaurant = current
          ? await management.updateTable(owner, restaurant.id, current.id, { ...table, active: true })
          : await management.addTable(owner, restaurant.id, { ...table, active: true });
      }
      const currentMenu = await menus.ownerMenu(owner, restaurant.id);
      for (const dish of menu) {
        const existing = currentMenu.find((i) => i.name.toLowerCase() === dish.name.toLowerCase());
        const details = { ...dish, available: true };
        if (existing) await menus.update(owner, restaurant.id, existing.id, details);
        else await menus.add(owner, restaurant.id, details);
      }
      if (restaurant.status !== 'PUBLISHED') restaurant = await management.publish(owner, restaurant.id);
      logger.log(`Restaurante listo: ${restaurant.name} (${restaurant.municipality})`);
      return restaurant;
    }

    const owners = new Map<string, Actor>();
    for (const o of DEMO_OWNERS) owners.set(o.key, await ensureUser(o.key, o.fullName, o.phone, 'RESTAURANT_OWNER'));

    const published: OwnerRestaurant[] = [];
    for (const data of DEMO_RESTAURANTS) {
      const owner = owners.get(data.owner);
      if (!owner) throw new Error(`Dueño desconocido en los datos de demo: ${data.owner}`);
      published.push(await ensureRestaurant(owner, data));
    }

    // Dos reservas próximas para que "Mis reservas" de la clienta no esté vacío.
    const customer = await ensureUser(DEMO_CUSTOMER.key, DEMO_CUSTOMER.fullName, DEMO_CUSTOMER.phone, 'CUSTOMER');
    const upcoming = (await reservations.listMine(customer)).filter((r) => r.status === 'CONFIRMED');
    const wanted = [
      { name: 'Truchera Río Quindío', days: 3, partySize: 4 },
      { name: 'Hacienda Mirador del Roble', days: 9, partySize: 2 },
    ];
    for (const w of wanted) {
      const restaurant = published.find((r) => r.name === w.name);
      if (!restaurant || upcoming.some((r) => r.restaurantId === restaurant.id)) continue;
      for (let extra = 0; extra < 7; extra++) {
        const { slots } = await reservations.availability(restaurant.id, colombianDate(w.days + extra), w.partySize);
        const slot = slots[Math.floor(slots.length / 2)];
        if (!slot) continue;
        const booked = await reservations.book(customer, {
          restaurantId: restaurant.id,
          startsAt: new Date(slot.startsAt),
          partySize: w.partySize,
          notes: 'Reserva de demostración',
        });
        logger.log(`Reserva ${booked.code} en ${restaurant.name} (${slot.startsAt})`);
        break;
      }
    }
    const guests: Actor[] = [customer];
    for (const g of DEMO_GUESTS) guests.push(await ensureUser(g.key, g.fullName, g.phone, 'CUSTOMER'));
    const ownerOf = (restaurant: OwnerRestaurant): Actor => {
      const data = DEMO_RESTAURANTS.find((d) => d.name === restaurant.name);
      const owner = data && owners.get(data.owner);
      if (!owner) throw new Error(`Sin dueño para ${restaurant.name}`);
      return owner;
    };
    await seedHistory(app, { restaurants: published, ownerOf, guests });
    await seedExperiences(app, { restaurants: published, ownerOf, guests });

    logger.log(`Listo: ${published.length} restaurantes publicados. Correos en @${DEMO_EMAIL_DOMAIN}.`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
