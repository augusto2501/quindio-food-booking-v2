import { describe, expect, it } from 'vitest';
import { computeSlots, type AvailabilityInput } from './availability.js';
import { localTimeOf } from './local-time.js';
import { BestFitTableStrategy } from './table-assignment.js';

const strategy = new BestFitTableStrategy();
// Jueves 24 de diciembre de 2026, hora Colombia.
const DATE = '2026-12-24';

const base = (overrides: Partial<AvailabilityInput> = {}): AvailabilityInput => ({
  date: DATE,
  partySize: 2,
  reservationMinutes: 90,
  openingHours: [{ weekday: 4, opens: '18:00', closes: '22:00' }],
  tables: [
    { id: 'grande', label: 'Mesa 8', capacity: 8, active: true },
    { id: 'pareja', label: 'Mesa 2', capacity: 2, active: true },
    { id: 'cuatro', label: 'Mesa 4', capacity: 4, active: true },
  ],
  occupations: [],
  now: new Date('2026-12-20T12:00:00-05:00'),
  ...overrides,
});

describe('computeSlots', () => {
  it('ofrece franjas cada 30 min y la reserva completa termina antes del cierre', () => {
    const slots = computeSlots(base(), strategy);
    expect(slots.map((s) => localTimeOf(s.startsAt))).toEqual(['18:00', '18:30', '19:00', '19:30', '20:00', '20:30']);
  });

  it('no ofrece nada un día sin horario', () => {
    expect(computeSlots(base({ date: '2026-12-25' }), strategy)).toEqual([]);
  });

  it('respeta la anticipación mínima de una hora', () => {
    const slots = computeSlots(base({ now: new Date('2026-12-24T18:10:00-05:00') }), strategy);
    expect(slots.map((s) => localTimeOf(s.startsAt))[0]).toBe('19:30');
  });

  it('no permite reservar más de 60 días adelante', () => {
    expect(computeSlots(base({ now: new Date('2026-10-01T12:00:00-05:00') }), strategy)).toEqual([]);
  });

  it('escoge primero la mesa más pequeña donde cabe el grupo (mejor ajuste)', () => {
    const [first] = computeSlots(base(), strategy);
    expect(first?.tables.map((t) => t.id)).toEqual(['pareja', 'cuatro', 'grande']);
  });

  it('excluye mesas ocupadas en horarios que se cruzan, aunque sea parcialmente', () => {
    const occupations = [
      { tableId: 'pareja', startsAt: new Date('2026-12-24T19:00:00-05:00'), endsAt: new Date('2026-12-24T20:30:00-05:00') },
    ];
    const slots = computeSlots(base({ occupations }), strategy);
    const at = (time: string) => slots.find((s) => localTimeOf(s.startsAt) === time)?.tables.map((t) => t.id);
    // 18:00–19:30 se cruza con 19:00–20:30: la mesa de pareja no está libre.
    expect(at('18:00')).toEqual(['cuatro', 'grande']);
    expect(at('19:30')).toEqual(['cuatro', 'grande']);
    // 20:30–22:00 empieza justo cuando la otra termina: no se cruzan.
    expect(at('20:30')).toEqual(['pareja', 'cuatro', 'grande']);
  });

  it('desaparece la franja si no queda ninguna mesa para el grupo', () => {
    const slots = computeSlots(base({ partySize: 9 }), strategy);
    expect(slots).toEqual([]);
  });

  it('ignora mesas inactivas', () => {
    const tables = [{ id: 'unica', label: 'Mesa 4', capacity: 4, active: false }];
    expect(computeSlots(base({ tables }), strategy)).toEqual([]);
  });
});
