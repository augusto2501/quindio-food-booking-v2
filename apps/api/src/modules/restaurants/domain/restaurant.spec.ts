import { describe, expect, it } from 'vitest';
import { Restaurant, type RestaurantProfile } from './restaurant.js';
import { slugify } from './slug.js';

const now = new Date('2026-12-21T15:00:00Z');
const profile: RestaurantProfile = {
  name: 'Fonda del Cafetal',
  description: 'Cocina típica quindiana con ingredientes de fincas vecinas y vista al valle.',
  municipality: 'Salento',
  address: 'Calle Real # 4-20',
  cuisine: 'Típica paisa',
  phone: '3105551234',
  priceLevel: 2,
  reservationMinutes: 90,
  coverPhoto: null,
};
const owner = { id: 'owner-1', role: 'RESTAURANT_OWNER' as const };
const draft = () => Restaurant.create({ id: 'r1', ownerId: owner.id, slug: 'fonda-del-cafetal-salento', profile, now });
const complete = () =>
  draft()
    .setOpeningHours([{ weekday: 5, opens: '12:00', closes: '22:00' }], now)
    .addTable({ id: 't1', label: 'Mesa 1', capacity: 4, active: true }, now);

describe('Restaurant', () => {
  it('nace como borrador', () => {
    expect(draft().status).toBe('DRAFT');
  });

  it('no se publica sin horario ni mesas, y explica qué falta', () => {
    expect(() => draft().publish(now)).toThrow(/al menos un día de atención, al menos una mesa activa/);
  });

  it('se publica con la información completa', () => {
    expect(complete().publish(now).status).toBe('PUBLISHED');
  });

  it('un restaurante publicado no puede quedarse sin mesas activas', () => {
    const published = complete().publish(now);
    expect(() => published.updateTable('t1', { label: 'Mesa 1', capacity: 4, active: false }, now)).toThrow(
      /Despublícalo primero/,
    );
  });

  it('no permite dos mesas con la misma etiqueta (sin importar mayúsculas)', () => {
    expect(() => complete().addTable({ id: 't2', label: ' mesa 1 ', capacity: 2, active: true }, now)).toThrow(
      /Ya existe una mesa/,
    );
  });

  it('solo su dueño o un administrador lo gestionan; a los demás no se les revela que existe', () => {
    const r = draft();
    expect(() => r.assertManageableBy(owner)).not.toThrow();
    expect(() => r.assertManageableBy({ id: 'admin', role: 'ADMIN' })).not.toThrow();
    expect(() => r.assertManageableBy({ id: 'otro', role: 'RESTAURANT_OWNER' })).toThrow(/no encontrado/);
    expect(() => r.assertManageableBy({ id: owner.id, role: 'CUSTOMER' })).toThrow(/no encontrado/);
  });

  it('es inmutable: cada cambio devuelve un restaurante nuevo', () => {
    const before = draft();
    const after = before.updateProfile({ ...profile, priceLevel: 3 }, now);
    expect(before.profile.priceLevel).toBe(2);
    expect(after.profile.priceLevel).toBe(3);
  });

  it('calcula el grupo máximo solo con mesas activas', () => {
    const r = complete()
      .addTable({ id: 't2', label: 'Terraza', capacity: 8, active: false }, now)
      .addTable({ id: 't3', label: 'Ventana', capacity: 6, active: true }, now);
    expect(r.maxPartySize).toBe(6);
  });
});

describe('slugify', () => {
  it('quita tildes y símbolos', () => {
    expect(slugify('Café Jesús Martín', 'Calarcá')).toBe('cafe-jesus-martin-calarca');
  });
});
