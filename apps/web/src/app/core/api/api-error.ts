import { HttpErrorResponse } from '@angular/common/http';
import type { ApiProblem } from '@qfb/contracts';

/** Error de la API ya interpretado (RFC 9457), listo para mostrar. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

function isProblem(body: unknown): body is ApiProblem {
  return typeof body === 'object' && body !== null && 'code' in body && 'detail' in body;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return new ApiError(0, 'NETWORK', 'No hay conexión con el servidor. Revisa tu internet.');
    }
    if (isProblem(error.error)) {
      const fields = Object.fromEntries((error.error.errors ?? []).map((e) => [e.path, e.message]));
      return new ApiError(error.status, error.error.code, error.error.detail, fields);
    }
    return new ApiError(error.status, `HTTP_${error.status}`, 'Ocurrió un error inesperado. Intenta de nuevo.');
  }
  return new ApiError(0, 'UNKNOWN', 'Ocurrió un error inesperado. Intenta de nuevo.');
}
