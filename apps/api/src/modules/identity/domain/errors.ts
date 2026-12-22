import { DomainError } from '../../../shared/domain/domain-error.js';

/** Un único mensaje para correo o contraseña incorrectos: no revela qué correos existen. */
export const invalidCredentials = () =>
  new DomainError('unauthorized', 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos');

export const accountLocked = () =>
  new DomainError(
    'too_many_attempts',
    'ACCOUNT_LOCKED',
    'Demasiados intentos fallidos. Por seguridad, espera unos minutos e intenta de nuevo.',
  );

export const emailAlreadyRegistered = () =>
  new DomainError('conflict', 'EMAIL_ALREADY_REGISTERED', 'Ya existe una cuenta con ese correo');

export const invalidSession = () =>
  new DomainError('unauthorized', 'INVALID_SESSION', 'Tu sesión expiró. Inicia sesión de nuevo.');
