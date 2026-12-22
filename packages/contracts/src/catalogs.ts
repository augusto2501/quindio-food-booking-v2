/**
 * Catálogos y reglas sin dependencias (no importan Zod). Separados de los
 * esquemas para que la web pueda usarlos sin cargar el validador en el
 * paquete inicial.
 */
/** Zona horaria de todos los restaurantes: Colombia no usa horario de verano (UTC-5). */
export const RESTAURANT_TIME_ZONE = 'America/Bogota';
export const RESTAURANT_UTC_OFFSET = '-05:00';

/** Los 12 municipios del Quindío. */
export const MUNICIPALITIES = [
  'Armenia',
  'Buenavista',
  'Calarcá',
  'Circasia',
  'Córdoba',
  'Filandia',
  'Génova',
  'La Tebaida',
  'Montenegro',
  'Pijao',
  'Quimbaya',
  'Salento',
] as const;
export type Municipality = (typeof MUNICIPALITIES)[number];

export const CUISINES = [
  'Típica paisa',
  'Cafetera de autor',
  'Parrilla',
  'Pescados y mariscos',
  'Italiana',
  'Vegetariana',
  'Internacional',
  'Fusión',
  'Cafetería y repostería',
] as const;
export type Cuisine = (typeof CUISINES)[number];

/**
 * Fotos de portada curadas (licencias libres, servidas por la propia web).
 * El restaurante elige una de esta lista: no se suben archivos, así no hay
 * riesgo de contenido malicioso ni de imágenes de terceros sin licencia.
 * Créditos y textos alternativos: apps/web/src/app/shared/photos.ts.
 */
export const COVER_PHOTOS = [
  'bandeja-paisa',
  'trucha-almendras',
  'granos-cafe',
  'finca-cafetera',
  'fachada-filandia',
  'calle-filandia',
  'arepas',
  'taza-cafe',
  'parrilla',
  'pizza',
  'bowl-vegetariano',
  'postre',
] as const;
export type CoverPhoto = (typeof COVER_PHOTOS)[number];

/** Secciones de la carta, en el orden en que se muestran. */
export const MENU_CATEGORIES = ['Entradas', 'Platos fuertes', 'Postres', 'Bebidas'] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

/** Precios de la carta en pesos colombianos, sin decimales y redondeados a centenas. */
export const MENU_PRICE_MIN = 1000;
export const MENU_PRICE_MAX = 1_000_000;
/** Una carta extensa tiene unos 60 platos; el límite evita abusos de almacenamiento. */
export const MENU_MAX_ITEMS = 80;

/**
 * Fotos curadas para los platos (mismo criterio que las portadas: licencias
 * libres, servidas por la propia web). Incluye las de portada.
 */
export const DISH_PHOTOS = [
  'bandeja-paisa',
  'trucha-almendras',
  'arepas',
  'taza-cafe',
  'parrilla',
  'pizza',
  'bowl-vegetariano',
  'postre',
  'sancocho',
  'arroz-con-leche',
  'chocolate-santafereno',
  'tinto',
  'ceviche',
  'lasagna',
  'pasta',
  'costillas',
  'hamburguesa-vegetal',
  'ensalada',
  'limonada-coco',
  'jugo-mora',
  'bandeja-sencilla',
  'trucha-arepa',
  'arepa-queso',
  'latte',
  'churrasco',
  'pizza-horno',
  'tostada-aguacate',
] as const;
export type DishPhoto = (typeof DISH_PHOTOS)[number];

/** Qué significa cada nivel de precio: gasto aproximado por persona, en pesos colombianos. */
export const PRICE_LEVEL_RANGES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Menos de $25.000 por persona',
  2: '$25.000 a $50.000 por persona',
  3: '$50.000 a $90.000 por persona',
  4: 'Más de $90.000 por persona',
};

export const RESTAURANT_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

/** 0 = domingo … 6 = sábado, como Date.getDay(). */
export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;

export const TABLE_CAPACITY_MIN = 1;
export const TABLE_CAPACITY_MAX = 20;
export const RESERVATION_MINUTES_OPTIONS = [60, 90, 120, 150] as const;

export const ROLES = ['CUSTOMER', 'RESTAURANT_OWNER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

/** Roles que una persona puede escoger al registrarse (ADMIN solo se siembra). */
export const SELF_SERVICE_ROLES = ['CUSTOMER', 'RESTAURANT_OWNER'] as const;

/** Versión vigente de la política de tratamiento de datos (Ley 1581 de 2012). */
export const PRIVACY_POLICY_VERSION = '2026-12';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const RESERVATION_STATUSES = ['CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

/** Reglas de negocio visibles para el cliente (la API las hace cumplir). */
export const BOOKING_RULES = {
  slotStepMinutes: 30,
  minLeadMinutes: 60,
  maxDaysAhead: 60,
  customerCancelUntilMinutes: 120,
} as const;

