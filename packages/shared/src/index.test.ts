import { describe, expect, it } from 'vitest';

import * as compartido from './index';

describe('punto de entrada del paquete compartido', () => {
  it('exporta los esquemas que usan el formulario y la API', () => {
    expect(compartido.reservaInputSchema).toBeDefined();
    expect(compartido.reservaPatchSchema).toBeDefined();
    expect(compartido.listadoReservasQuerySchema).toBeDefined();
    expect(compartido.disponibilidadQuerySchema).toBeDefined();
    expect(compartido.asistenteMensajeSchema).toBeDefined();
    expect(compartido.interpretacionSchema).toBeDefined();
  });

  it('exporta las constantes de horario y paginación', () => {
    expect(compartido.HORARIOS).toEqual([
      '16:00',
      '17:00',
      '18:00',
      '19:00',
      '20:00',
      '21:00',
      '22:00',
      '23:00',
    ]);
    expect(compartido.POR_PAGINA_DEFECTO).toBe(10);
    expect(compartido.ESTADOS_RESERVA).toEqual(['confirmada', 'cancelada']);
    expect(compartido.ESTADOS_SENA).toEqual(['pendiente', 'pagada']);
  });

  it('exporta las utilidades de fecha', () => {
    expect(compartido.fechaDeHoy()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(compartido.esFechaReal('2030-04-31')).toBe(false);
  });
});
