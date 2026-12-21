import { HORARIOS, fechaDeHoy } from '@fulbito/shared';
import { describe, expect, it } from 'vitest';

import { CANCHAS, generarReservasSemilla } from './semillas';

describe('catálogo semilla', () => {
  it('publica tres canchas activas con tipos y precios variados', () => {
    expect(CANCHAS).toHaveLength(3);
    expect(CANCHAS.every((cancha) => cancha.activa)).toBe(true);
    expect(CANCHAS.map((cancha) => cancha.tipo)).toEqual(['futbol5', 'futbol5', 'futbol7']);
    expect(CANCHAS.map((cancha) => cancha.precioPorHora)).toEqual([15000, 18000, 22000]);
  });
});

describe('reservas semilla', () => {
  it('genera 40 reservas: la cantidad justa para probar paginación de 10', () => {
    expect(generarReservasSemilla()).toHaveLength(40);
  });

  it('reparte las reservas en varias fechas, canchas y estados', () => {
    const reservas = generarReservasSemilla();
    expect(new Set(reservas.map((reserva) => reserva.fecha)).size).toBe(8);
    expect(new Set(reservas.map((reserva) => reserva.canchaId)).size).toBe(3);
    expect(reservas.filter((reserva) => reserva.estado === 'confirmada')).toHaveLength(32);
    expect(reservas.filter((reserva) => reserva.estado === 'cancelada')).toHaveLength(8);
    expect(reservas.filter((reserva) => reserva.estadoSena === 'pagada')).toHaveLength(14);
    expect(reservas.filter((reserva) => reserva.estadoSena === 'pendiente')).toHaveLength(26);
  });

  it('incluye fechas pasadas y futuras respecto de hoy', () => {
    const fechas = new Set(generarReservasSemilla().map((reserva) => reserva.fecha));
    const hoy = fechaDeHoy();
    const hayPasada = [...fechas].some((fecha) => fecha < hoy);
    const hayFutura = [...fechas].some((fecha) => fecha > hoy);
    expect(hayPasada).toBe(true);
    expect(hayFutura).toBe(true);
  });

  it('no pisa turnos entre reservas confirmadas', () => {
    const claves = generarReservasSemilla()
      .filter((reserva) => reserva.estado === 'confirmada')
      .map((reserva) => `${reserva.fecha}|${reserva.canchaId}|${reserva.horaInicio}`);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it('usa solo turnos del horario de atención', () => {
    for (const reserva of generarReservasSemilla()) {
      expect(HORARIOS).toContain(reserva.horaInicio);
      expect(reserva.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(reserva.creadaEn).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
  });
});
