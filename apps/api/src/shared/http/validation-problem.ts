/** Lo mínimo de un issue de Standard Schema que necesitamos. */
export interface SchemaIssue {
  readonly message: string;
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[];
}

/** Error de validación de entrada con el detalle campo por campo. */
export class ValidationProblem extends Error {
  constructor(readonly errors: { path: string; message: string }[]) {
    super('Datos de entrada inválidos');
    this.name = 'ValidationProblem';
  }

  static fromIssues(issues: readonly SchemaIssue[]): ValidationProblem {
    return new ValidationProblem(
      issues.slice(0, 20).map((issue) => ({
        path: (issue.path ?? [])
          .map((segment) => (typeof segment === 'object' ? String(segment.key) : String(segment)))
          .join('.'),
        message: issue.message,
      })),
    );
  }
}
