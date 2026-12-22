import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { InvalidEnvironmentError, resolveFileVariables, validateEnv } from './env.js';

describe('configuración', () => {
  it('lee secretos desde archivos *_FILE', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qfb-env-'));
    writeFileSync(join(dir, 'secret'), 'valor-secreto\n');
    expect(resolveFileVariables({ DB_PASSWORD_FILE: join(dir, 'secret') })).toMatchObject({ DB_PASSWORD: 'valor-secreto' });
  });

  it('no arranca con configuración inválida y nunca muestra los valores', () => {
    try {
      validateEnv({ DATABASE_URL: 'mysql://usuario:clave-super-secreta@db/x', JWT_PRIVATE_KEY: 'no-pem' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidEnvironmentError);
      expect(String(error)).toContain('DATABASE_URL');
      expect(String(error)).not.toContain('clave-super-secreta');
    }
  });
});
