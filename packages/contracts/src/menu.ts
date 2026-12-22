import { z } from 'zod';
import { DISH_PHOTOS, MENU_CATEGORIES, MENU_PRICE_MAX, MENU_PRICE_MIN, type DishPhoto, type MenuCategory } from './catalogs.js';
import { singleLine } from './common.js';

/** Un plato de la carta, tal como lo envía el dueño del restaurante. */
export const menuItemSchema = z.object({
  category: z.enum(MENU_CATEGORIES, { message: 'Categoría de la carta inválida' }),
  name: singleLine(3, 80),
  description: z.string().trim().max(240, { message: 'Máximo 240 caracteres' }).default(''),
  priceCop: z
    .number({ message: 'Escribe el precio en pesos' })
    .int({ message: 'El precio va sin decimales' })
    .min(MENU_PRICE_MIN, { message: 'El precio mínimo es 1.000 pesos' })
    .max(MENU_PRICE_MAX, { message: 'Precio demasiado alto' })
    .multipleOf(100, { message: 'Redondea el precio a centenas' }),
  photo: z.enum(DISH_PHOTOS, { message: 'Foto no disponible' }).nullable().default(null),
  available: z.boolean().default(true),
});
export type MenuItemInput = z.input<typeof menuItemSchema>;

export interface MenuItemView {
  id: string;
  category: MenuCategory;
  name: string;
  description: string;
  priceCop: number;
  photo: DishPhoto | null;
  available: boolean;
}
