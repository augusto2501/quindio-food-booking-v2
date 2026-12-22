import { describe, expect, it } from 'vitest';
import {
  colombianMobileSchema,
  emailSchema,
  openingHoursSchema,
  passwordSchema,
  registerSchema,
  restaurantProfileSchema,
} from './index.js';

describe('contratos compartidos', () => {
  it('normaliza el correo a minúsculas y sin espacios', () => {
    expect(emailSchema.parse('  Ana@Ejemplo.COM ')).toBe('ana@ejemplo.com');
  });

  it('normaliza celulares colombianos con +57 y espacios', () => {
    expect(colombianMobileSchema.parse('+57 310 555 1234')).toBe('3105551234');
    expect(colombianMobileSchema.safeParse('6067441234').success).toBe(false);
  });

  it('exige contraseñas largas con letras y números', () => {
    expect(passwordSchema.safeParse('corta1').success).toBe(false);
    expect(passwordSchema.safeParse('solamenteletras').success).toBe(false);
    expect(passwordSchema.safeParse('cafe del quindio 2026').success).toBe(true);
  });

  it('rechaza el registro sin aceptar la política de datos', () => {
    const result = registerSchema.safeParse({
      fullName: 'Ana Gómez',
      email: 'ana@ejemplo.com',
      password: 'cafe del quindio 2026',
      phone: '3105551234',
      role: 'CUSTOMER',
      acceptPrivacyPolicy: false,
    });
    expect(result.success).toBe(false);
  });

  it('no permite registrarse como ADMIN', () => {
    const result = registerSchema.safeParse({
      fullName: 'Intruso',
      email: 'x@ejemplo.com',
      password: 'cafe del quindio 2026',
      phone: '3105551234',
      role: 'ADMIN',
      acceptPrivacyPolicy: true,
    });
    expect(result.success).toBe(false);
  });

  it('rechaza horarios con cierre antes de apertura o días repetidos', () => {
    expect(openingHoursSchema.safeParse([{ weekday: 1, opens: '18:00', closes: '12:00' }]).success).toBe(false);
    expect(
      openingHoursSchema.safeParse([
        { weekday: 1, opens: '12:00', closes: '15:00' },
        { weekday: 1, opens: '18:00', closes: '22:00' },
      ]).success,
    ).toBe(false);
  });

  describe('foto de portada del restaurante', () => {
    const profile = {
      name: 'Fonda del Cafetal',
      description: 'Cocina típica quindiana con ingredientes de fincas vecinas y vista al valle.',
      municipality: 'Salento',
      address: 'Calle Real # 4-20',
      cuisine: 'Típica paisa',
      phone: '3105551234',
      priceLevel: 2,
      reservationMinutes: 90,
    };

    it('si no se envía, queda en null (portada ilustrada)', () => {
      expect(restaurantProfileSchema.parse(profile).coverPhoto).toBeNull();
    });

    it('acepta solo fotos del catálogo curado', () => {
      expect(restaurantProfileSchema.parse({ ...profile, coverPhoto: 'bandeja-paisa' }).coverPhoto).toBe('bandeja-paisa');
      expect(restaurantProfileSchema.safeParse({ ...profile, coverPhoto: '../../etc/passwd' }).success).toBe(false);
      expect(restaurantProfileSchema.safeParse({ ...profile, coverPhoto: 'https://otro-sitio.co/foto.jpg' }).success).toBe(false);
    });
  });
});
