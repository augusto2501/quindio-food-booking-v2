import { readFileSync } from 'node:fs';
import { z } from 'zod';

const booleanFromString = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true');

/** Llave en PEM: se pasa directa (variable) o como ruta a un archivo (`*_FILE`). */
const pem = z.string().trim().startsWith('-----BEGIN', { message: 'no es una llave PEM' });

/**
 * Configuración de la API. Si algo falta o es inválido, la API no arranca y el
 * error dice qué variable falló, nunca su valor (podría ser un secreto).
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  HTTP_HOST: z.string().min(1).default('127.0.0.1'),
  HTTP_PORT: z.coerce.number().int().positive().default(3000),
  /** Saltos de proxy de confianza (nginx delante = 1) para leer la IP real. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  /** Origen público de la web, para CORS en desarrollo y enlaces en correos. */
  WEB_ORIGIN: z.url(),

  /** Sin contraseña en la URL: va aparte en DATABASE_PASSWORD(_FILE). */
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_PASSWORD: z.string().min(16).optional(),
  DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(50).default(10),

  JWT_PRIVATE_KEY: pem,
  JWT_PUBLIC_KEY: pem,
  JWT_KEY_ID: z.string().min(4).max(64),
  JWT_ISSUER: z.url(),
  JWT_AUDIENCE: z.string().min(3),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(600),
  REFRESH_TOKEN_IDLE_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  REFRESH_TOKEN_ABSOLUTE_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  /** En producción la cookie del refresh token exige HTTPS. */
  COOKIE_SECURE: booleanFromString.default(true),

  ADMIN_EMAIL: z.email().optional(),
  ADMIN_PASSWORD: z.string().min(16).optional(),

  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  /** never: solo para Mailpit en local. En producción, required. */
  SMTP_STARTTLS: z.enum(['required', 'opportunistic', 'never']).default('required'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().min(3),
}).refine((env) => env.REFRESH_TOKEN_ABSOLUTE_DAYS >= env.REFRESH_TOKEN_IDLE_DAYS, {
  message: 'la vida absoluta del refresh token no puede ser menor que la de inactividad',
  path: ['REFRESH_TOKEN_ABSOLUTE_DAYS'],
}).refine((env) => env.NODE_ENV !== 'production' || env.COOKIE_SECURE, {
  message: 'en producción la cookie de sesión debe ser Secure',
  path: ['COOKIE_SECURE'],
});

export type Env = z.infer<typeof envSchema>;

export class InvalidEnvironmentError extends Error {
  constructor(issues: readonly string[]) {
    super(`Variables de entorno inválidas:\n${issues.map((i) => `  - ${i}`).join('\n')}`);
    this.name = 'InvalidEnvironmentError';
  }
}

/**
 * Secretos como archivos (Docker secrets): `JWT_PRIVATE_KEY_FILE=/run/secrets/x`
 * carga el contenido en `JWT_PRIVATE_KEY`. Así los secretos no quedan a la
 * vista en `docker inspect` ni en el entorno del proceso.
 */
export function resolveFileVariables(raw: Record<string, unknown>): Record<string, unknown> {
  const resolved: Record<string, unknown> = { ...raw };
  for (const [key, value] of Object.entries(raw)) {
    if (!key.endsWith('_FILE') || typeof value !== 'string' || value === '') continue;
    const target = key.slice(0, -'_FILE'.length);
    if (resolved[target] !== undefined && resolved[target] !== '') continue;
    try {
      resolved[target] = readFileSync(value, 'utf8').trim();
    } catch {
      throw new InvalidEnvironmentError([`${key}: no se pudo leer el archivo`]);
    }
  }
  return resolved;
}

/** Para `ConfigModule.forRoot({ validate })`. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(resolveFileVariables(raw));
  if (result.success) return result.data;
  throw new InvalidEnvironmentError(
    result.error.issues.map((issue) => `${issue.path.join('.') || '(general)'}: ${issue.message}`),
  );
}
