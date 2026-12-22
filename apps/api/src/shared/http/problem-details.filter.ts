import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { ApiProblem } from '@qfb/contracts';
import type { Request, Response } from 'express';
import { DomainError, type DomainErrorKind } from '../domain/domain-error.js';
import { ValidationProblem } from './validation-problem.js';

const STATUS_BY_KIND: Record<DomainErrorKind, number> = {
  validation: HttpStatus.BAD_REQUEST,
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
  forbidden: HttpStatus.FORBIDDEN,
  unauthorized: HttpStatus.UNAUTHORIZED,
  rule_violation: HttpStatus.UNPROCESSABLE_ENTITY,
  too_many_attempts: HttpStatus.TOO_MANY_REQUESTS,
};

const TITLE_BY_STATUS: Record<number, string> = {
  400: 'Datos inválidos',
  401: 'Sesión requerida',
  403: 'Acceso denegado',
  404: 'No encontrado',
  409: 'Conflicto',
  422: 'Regla de negocio incumplida',
  429: 'Demasiadas solicitudes',
  500: 'Error interno',
};

/**
 * Todas las respuestas de error con la misma forma (RFC 9457). Los errores
 * inesperados se registran completos en el log pero el cliente solo recibe un
 * mensaje genérico: nunca trazas, SQL ni rutas internas.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const problem = this.toProblem(exception);

    if (problem.status >= 500) {
      this.logger.error({ msg: 'Error no controlado', path: request.path, err: exception });
    }
    response.status(problem.status).type('application/problem+json').json(problem);
  }

  private toProblem(exception: unknown): ApiProblem {
    if (exception instanceof DomainError) {
      return this.problem(STATUS_BY_KIND[exception.kind], exception.code, exception.message);
    }
    if (exception instanceof ValidationProblem) {
      return { ...this.problem(400, 'VALIDATION_FAILED', 'Revisa los campos marcados'), errors: exception.errors };
    }
    if (exception instanceof ThrottlerException) {
      return this.problem(429, 'RATE_LIMITED', 'Demasiadas solicitudes. Intenta de nuevo en un momento.');
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const detail = status >= 500 ? 'Ocurrió un error inesperado' : this.safeMessage(exception);
      return this.problem(status, `HTTP_${status}`, detail);
    }
    return this.problem(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado. Intenta más tarde.');
  }

  private safeMessage(exception: HttpException): string {
    const body = exception.getResponse();
    if (typeof body === 'string') return body;
    if (typeof body === 'object' && body && 'message' in body && typeof body.message === 'string') {
      return body.message;
    }
    return exception.message;
  }

  private problem(status: number, code: string, detail: string): ApiProblem {
    return {
      type: `https://quindiofoodbooking.co/errores/${code.toLowerCase().replaceAll('_', '-')}`,
      title: TITLE_BY_STATUS[status] ?? 'Error',
      status,
      code,
      detail,
    };
  }
}
