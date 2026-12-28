import { describe, expect, it } from 'vitest';

import { esFechaReal, fechaDeHoy, sumarDias } from './fechas';

describe('fechaDeHoy', () => {
  it('devuelve la fecha de hoy con formato YYYY-MM-DD', () => {
    expect(fechaDeHoy()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(esFechaReal(fechaDeHoy())).toBe(true);
  });
});

describe('sumarDias', () => {
  it('suma días dentro del mismo mes', () => {
    expect(sumarDias('2030-06-10', 3)).toBe('2030-06-13');
  });

  it('cruza meses y años', () => {
    expect(sumarDias('2030-12-30', 3)).toBe('2031-01-02');
    expect(sumarDias('2030-01-01', -1)).toBe('2029-12-31');
  });

  it('respeta años bisiestos', () => {
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('esFechaReal', () => {
  it('acepta fechas existentes en el calendario', () => {
    expect(esFechaReal('2030-01-15')).toBe(true);
    expect(esFechaReal('2028-02-29')).toBe(true); // año bisiesto
  });

  it('rechaza fechas inexistentes', () => {
    expect(esFechaReal('2030-02-30')).toBe(false);
    expect(esFechaReal('2030-02-29')).toBe(false); // no bisiesto
    expect(esFechaReal('2030-13-01')).toBe(false);
    expect(esFechaReal('2030-01-32')).toBe(false);
  });

  it('rechaza textos que no son una fecha', () => {
    expect(esFechaReal('hola')).toBe(false);
    expect(esFechaReal('2030-1-5')).toBe(false);
    expect(esFechaReal('')).toBe(false);
  });
});
