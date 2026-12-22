import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, SELF_SERVICE_ROLES, type Role } from './catalogs.js';
import { singleLine } from './common.js';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, { message: 'Correo demasiado largo' })
  .pipe(z.email({ message: 'Correo electrónico inválido' }));

/**
 * Contraseña: largo antes que reglas de composición (NIST SP 800-63B). Se pide
 * al menos una letra y un número para descartar las más triviales.
 */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { message: `Mínimo ${PASSWORD_MIN_LENGTH} caracteres` })
  .max(PASSWORD_MAX_LENGTH, { message: `Máximo ${PASSWORD_MAX_LENGTH} caracteres` })
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), {
    message: 'Debe incluir letras y números',
  });

/** Celular colombiano: 10 dígitos que empiezan por 3, con o sin +57. */
export const colombianMobileSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^\+57/, ''))
  .pipe(z.string().regex(/^3\d{9}$/, { message: 'Celular inválido (10 dígitos, empieza por 3)' }));

export const registerSchema = z.object({
  fullName: singleLine(3, 120),
  email: emailSchema,
  password: passwordSchema,
  phone: colombianMobileSchema,
  role: z.enum(SELF_SERVICE_ROLES),
  acceptPrivacyPolicy: z.literal(true, {
    message: 'Debes aceptar la política de tratamiento de datos',
  }),
});
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.input<typeof loginSchema>;

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  createdAt: string;
}

export interface SessionResponse {
  accessToken: string;
  expiresIn: number;
  user: UserProfile;
}
