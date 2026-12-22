import { describe, expect, it } from 'vitest';
import { safeReturnUrl } from './guards';

describe('safeReturnUrl (evita redirecciones abiertas tras el ingreso)', () => {
  it.each([
    ['/mis-reservas', '/mis-reservas'],
    ['/restaurantes/fonda?x=1', '/restaurantes/fonda?x=1'],
    ['https://sitio-malicioso.co', '/'],
    ['//sitio-malicioso.co', '/'],
    ['javascript:alert(1)', '/'],
    [undefined, '/'],
    ['', '/'],
  ])('%s → %s', (input, expected) => {
    expect(safeReturnUrl(input)).toBe(expected);
  });
});
