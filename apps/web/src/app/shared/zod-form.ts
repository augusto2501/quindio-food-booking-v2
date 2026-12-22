import { signal } from '@angular/core';
import type { z } from 'zod';

/**
 * Valida un formulario con el MISMO esquema Zod que usa la API (paquete
 * @qfb/contracts): las reglas no se duplican ni se desincronizan.
 */
export function createFormErrors() {
  const errors = signal<Record<string, string>>({});
  return {
    errors: errors.asReadonly(),
    validate<S extends z.ZodType>(schema: S, value: unknown): z.output<S> | null {
      const result = schema.safeParse(value);
      if (result.success) {
        errors.set({});
        return result.data;
      }
      const next: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_';
        next[key] ??= issue.message;
      }
      errors.set(next);
      return null;
    },
    set(next: Record<string, string>) {
      errors.set(next);
    },
    clear() {
      errors.set({});
    },
  };
}
