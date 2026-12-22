import { z } from 'zod';

export const uuidSchema = z.uuid({ message: 'Identificador inválido' });

/** Texto de una línea: sin espacios sobrantes ni caracteres de control. */
export const singleLine = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, { message: `Debe tener al menos ${min} caracteres` })
    .max(max, { message: `Debe tener máximo ${max} caracteres` })
    // oxlint-disable-next-line no-control-regex
    .refine((v) => !/[\u0000-\u001f\u007f]/.test(v), { message: 'Contiene caracteres no permitidos' });

/**
 * Texto de varias líneas (reseñas, descripciones): admite saltos de línea pero
 * no otros caracteres de control, y no más de dos líneas en blanco seguidas.
 */
export const multiLine = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n'))
    .pipe(
      z
        .string()
        .min(min, { message: `Debe tener al menos ${min} caracteres` })
        .max(max, { message: `Debe tener máximo ${max} caracteres` })
        // oxlint-disable-next-line no-control-regex
        .refine((v) => !/[\u0000-\u0009\u000b-\u001f\u007f]/.test(v), { message: 'Contiene caracteres no permitidos' }),
    );

/** Fecha de calendario en formato ISO (AAAA-MM-DD) que existe de verdad. */
export const isoDateSchema = z.iso.date({ message: 'Fecha inválida (AAAA-MM-DD)' });

/** Hora local en formato 24 h (HH:MM). */
export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Hora inválida (HH:MM, 24 horas)' });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** Forma única de los errores de la API (RFC 9457, problem details). */
export interface ApiProblem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail: string;
  errors?: { path: string; message: string }[];
}

/** Convierte "HH:MM" en minutos desde la medianoche. */
export function minutesOfDay(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
