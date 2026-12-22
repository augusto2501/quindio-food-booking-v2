import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgSchema,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { CUISINES, MENU_CATEGORIES, MUNICIPALITIES, type CoverPhoto, type DishPhoto } from '@qfb/contracts';

export const restaurantsSchema = pgSchema('restaurants');

export const restaurantStatusEnum = restaurantsSchema.enum('restaurant_status', ['DRAFT', 'PUBLISHED']);
export const municipalityEnum = restaurantsSchema.enum('municipality', MUNICIPALITIES);
export const cuisineEnum = restaurantsSchema.enum('cuisine', CUISINES);
export const menuCategoryEnum = restaurantsSchema.enum('menu_category', MENU_CATEGORIES);

/**
 * `owner_id` es el id del usuario en identity, sin llave foránea entre
 * esquemas: cada módulo es dueño de sus tablas (monolito modular). La
 * integridad la garantiza la aplicación, que solo usa ids de sesiones válidas.
 */
export const restaurants = restaurantsSchema.table(
  'restaurants',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id').notNull(),
    slug: text('slug').notNull(),
    status: restaurantStatusEnum('status').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    municipality: municipalityEnum('municipality').notNull(),
    address: text('address').notNull(),
    cuisine: cuisineEnum('cuisine').notNull(),
    phone: text('phone').notNull(),
    priceLevel: smallint('price_level').notNull(),
    reservationMinutes: smallint('reservation_minutes').notNull(),
    /** La lista válida la impone la aplicación (Zod); la base garantiza el formato de la clave. */
    coverPhoto: text('cover_photo').$type<CoverPhoto>(),
    version: integer('version').notNull().default(1),
    /**
     * Proyección de las reseñas (módulo reviews): suma y cantidad de estrellas.
     * Se ajustan con incrementos atómicos, nunca con el UPDATE del agregado.
     */
    ratingSum: integer('rating_sum').notNull().default(0),
    ratingCount: integer('rating_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('restaurants_slug_unique').on(t.slug),
    index('restaurants_owner_idx').on(t.ownerId),
    index('restaurants_public_search_idx').on(t.status, t.municipality, t.cuisine),
    check('restaurants_slug_format', sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('restaurants_price_level', sql`${t.priceLevel} between 1 and 4`),
    check('restaurants_reservation_minutes', sql`${t.reservationMinutes} in (60, 90, 120, 150)`),
    check('restaurants_phone_format', sql`${t.phone} ~ '^3[0-9]{9}$'`),
    check('restaurants_description_length', sql`char_length(${t.description}) between 40 and 1200`),
    check('restaurants_version', sql`${t.version} >= 1`),
    check('restaurants_rating', sql`${t.ratingCount} >= 0 and ${t.ratingSum} between ${t.ratingCount} and 5 * ${t.ratingCount}`),
    check('restaurants_cover_photo_format', sql`${t.coverPhoto} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

export const diningTables = restaurantsSchema.table(
  'dining_tables',
  {
    id: uuid('id').primaryKey(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    capacity: smallint('capacity').notNull(),
    active: boolean('active').notNull().default(true),
  },
  (t) => [
    uniqueIndex('dining_tables_label_unique').on(t.restaurantId, sql`lower(${t.label})`),
    check('dining_tables_capacity', sql`${t.capacity} between 1 and 20`),
  ],
);

export const openingHours = restaurantsSchema.table(
  'opening_hours',
  {
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    weekday: smallint('weekday').notNull(),
    opens: time('opens').notNull(),
    closes: time('closes').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.restaurantId, t.weekday] }),
    check('opening_hours_weekday', sql`${t.weekday} between 0 and 6`),
    check('opening_hours_order', sql`${t.closes} > ${t.opens}`),
  ],
);

/** Carta: un plato por fila. Se borra con el restaurante (cascada dentro del mismo módulo). */
export const menuItems = restaurantsSchema.table(
  'menu_items',
  {
    id: uuid('id').primaryKey(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    category: menuCategoryEnum('category').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    priceCop: integer('price_cop').notNull(),
    photo: text('photo').$type<DishPhoto>(),
    available: boolean('available').notNull().default(true),
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('menu_items_name_unique').on(t.restaurantId, sql`lower(${t.name})`),
    index('menu_items_order_idx').on(t.restaurantId, t.category, t.position),
    check('menu_items_price', sql`${t.priceCop} between 1000 and 1000000 and ${t.priceCop} % 100 = 0`),
    check('menu_items_name_length', sql`char_length(${t.name}) between 3 and 80`),
    check('menu_items_description_length', sql`char_length(${t.description}) <= 240`),
    check('menu_items_photo_format', sql`${t.photo} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('menu_items_position', sql`${t.position} >= 0`),
  ],
);
