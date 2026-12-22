import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Prueba de arquitectura del monolito modular. Falla si:
 *  1. un módulo importa algo interno de otro módulo (solo vale su index.ts);
 *  2. el dominio de un módulo depende de su infraestructura, de su capa de
 *     presentación o de librerías de infraestructura (Drizzle, pg, Express…);
 *  3. el núcleo compartido (src/shared) depende de algún módulo de negocio.
 */
const SRC = resolve(import.meta.dirname, '../src');
const MODULES = join(SRC, 'modules');
const IMPORT = /from\s+['"]([^'"]+)['"]/g;
const INFRA_PACKAGES = /^(drizzle-orm|pg|express|@nestjs\/platform-express|@nestjs\/mail|jose|@node-rs\/argon2)/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

function imports(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(IMPORT)].map((m) => m[1]!);
}

const moduleOf = (path: string) => relative(MODULES, path).split(sep)[0];
const layerOf = (path: string) => relative(MODULES, path).split(sep)[1];

describe('arquitectura', () => {
  it('los módulos solo se comunican a través de la API pública (index.ts) de los demás', () => {
    const violations: string[] = [];
    for (const file of files(MODULES)) {
      for (const spec of imports(file).filter((s) => s.startsWith('.'))) {
        const target = resolve(file, '..', spec).replace(/\.js$/, '.ts');
        if (!target.startsWith(MODULES)) continue;
        const from = moduleOf(file);
        const to = moduleOf(target);
        if (from !== to && relative(join(MODULES, to!), target) !== 'index.ts') {
          violations.push(`${relative(SRC, file)} → ${relative(SRC, target)}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('el dominio no depende de infraestructura, presentación ni otros módulos', () => {
    const violations: string[] = [];
    for (const file of files(MODULES).filter((f) => layerOf(f) === 'domain')) {
      for (const spec of imports(file)) {
        if (INFRA_PACKAGES.test(spec)) violations.push(`${relative(SRC, file)} usa ${spec}`);
        if (!spec.startsWith('.')) continue;
        const target = resolve(file, '..', spec);
        if (target.startsWith(MODULES) && (moduleOf(target) !== moduleOf(file) || layerOf(target) !== 'domain')) {
          violations.push(`${relative(SRC, file)} → ${relative(SRC, target)}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('el núcleo compartido no depende de ningún módulo de negocio', () => {
    const violations = files(join(SRC, 'shared'))
      .filter((f) => !f.endsWith(`database${sep}schema.ts`)) // agregador solo para drizzle-kit
      .flatMap((file) =>
        imports(file)
          .filter((spec) => spec.startsWith('.') && resolve(file, '..', spec).startsWith(MODULES))
          .map((spec) => `${relative(SRC, file)} → ${spec}`),
      );
    expect(violations).toEqual([]);
  });
});
