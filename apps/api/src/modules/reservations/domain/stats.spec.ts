import { describe, expect, it } from 'vitest';
import { addDays, buildStats, type ActivityRow } from './stats.js';

describe('estadísticas del restaurante', () => {
  const rows: ActivityRow[] = [
    { day: '2026-12-19', hour: 19, status: 'COMPLETED', reservations: 3, covers: 10 },
    { day: '2026-12-19', hour: 20, status: 'NO_SHOW', reservations: 1, covers: 2 },
    { day: '2026-12-20', hour: 13, status: 'CONFIRMED', reservations: 2, covers: 5 },
    { day: '2026-12-20', hour: 13, status: 'CANCELLED', reservations: 2, covers: 4 },
  ];

  it('suma días sin depender de la zona horaria del servidor', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('las canceladas solo cuentan para la tasa de cancelación', () => {
    const stats = buildStats({ from: '2026-12-15', to: '2026-12-21', rows, upcoming: 4 });
    expect(stats.totals).toEqual({ reservations: 6, covers: 17, completed: 3, noShow: 1, cancelled: 2, upcoming: 4 });
    expect(stats.noShowRate).toBe(0.25);
    expect(stats.cancellationRate).toBe(0.25);
  });

  it('incluye todos los días, horas y días de la semana aunque estén en cero', () => {
    const stats = buildStats({ from: '2026-12-15', to: '2026-12-21', rows, upcoming: 0 });
    expect(stats.byDay).toHaveLength(7);
    expect(stats.byDay.find((d) => d.date === '2026-12-19')).toEqual({ date: '2026-12-19', reservations: 4, covers: 12 });
    expect(stats.byHour).toHaveLength(24);
    expect(stats.byHour[13]?.reservations).toBe(2);
    // 2026-12-19 es sábado (6) y 2026-12-20 domingo (0).
    expect(stats.byWeekday[6]?.reservations).toBe(4);
    expect(stats.byWeekday[0]?.reservations).toBe(2);
  });

  it('sin reservas cerradas no inventa una tasa de inasistencia', () => {
    const stats = buildStats({ from: '2026-12-21', to: '2026-12-21', rows: [], upcoming: 0 });
    expect(stats.noShowRate).toBeNull();
    expect(stats.cancellationRate).toBeNull();
  });
});
