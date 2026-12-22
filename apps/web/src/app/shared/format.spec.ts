import { describe, expect, it } from 'vitest';
import { formatTime, priceSymbols } from './format';

describe('formatos', () => {
  it.each([
    ['00:00', '12:00 a. m.'],
    ['09:30', '9:30 a. m.'],
    ['12:00', '12:00 m.'],
    ['12:30', '12:30 p. m.'],
    ['19:00', '7:00 p. m.'],
  ])('hora %s → %s', (input, expected) => {
    expect(formatTime(input)).toBe(expected);
  });

  it('nivel de precio', () => {
    expect(priceSymbols(3)).toBe('$$$');
  });
});
