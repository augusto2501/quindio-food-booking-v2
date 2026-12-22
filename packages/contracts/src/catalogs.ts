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

