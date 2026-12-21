import { describe, expect, it } from 'vitest';

import { fechaDeHoy } from '../fechas';
import { reservaInputSchema, reservaPatchSchema } from './reserva';

const reservaValida = {
  canchaId: 'cancha-1',
  fecha: '2030-01-15',
  horaInicio: '21:00',
  nombreCliente: 'Juan Pérez',
  telefono: '+5491122334455',
};

/** Devuelve el mensaje exacto que reporta el esquema para un campo. */
function mensajeDe(campo: string, datos: unknown): string | undefined {
  const resultado = reservaInputSchema.safeParse(datos);
  if (resultado.success) return undefined;
  return resultado.error.issues.find((issue) => issue.path[0] === campo)?.message;
}

describe('reservaInputSchema', () => {
  it('acepta una reserva válida', () => {
    expect(reservaInputSchema.safeParse(reservaValida).success).toBe(true);
  });

  it('acepta la fecha de hoy', () => {
    const resultado = reservaInputSchema.safeParse({ ...reservaValida, fecha: fechaDeHoy() });
    expect(resultado.success).toBe(true);
  });

  it('recorta los espacios del nombre y del teléfono', () => {
    const resultado = reservaInputSchema.safeParse({
      ...reservaValida,
      nombreCliente: '  Ana Gómez  ',
      telefono: '  1122334455  ',
    });
    expect(resultado.success).toBe(true);
    if (!resultado.success) return;
    expect(resultado.data.nombreCliente).toBe('Ana Gómez');
    expect(resultado.data.telefono).toBe('1122334455');
  });

  it('rechaza una cancha vacía con el mensaje del esquema', () => {
    expect(mensajeDe('canchaId', { ...reservaValida, canchaId: '   ' })).toBe('Elegí una cancha');
  });

  it('rechaza la cancha que no viene con el mismo mensaje', () => {
    const { canchaId: _omitida, ...sinCancha } = reservaValida;
    expect(mensajeDe('canchaId', sinCancha)).toBe('Elegí una cancha');
  });

  it('rechaza una fecha con formato distinto de YYYY-MM-DD', () => {
    expect(mensajeDe('fecha', { ...reservaValida, fecha: '15/01/2030' })).toBe(
      'Ingresá una fecha válida',
    );
  });

  it('rechaza una fecha que no existe en el calendario', () => {
    expect(mensajeDe('fecha', { ...reservaValida, fecha: '2030-02-30' })).toBe(
      'Ingresá una fecha válida',
    );
  });

  it('rechaza una fecha pasada', () => {
    expect(mensajeDe('fecha', { ...reservaValida, fecha: '2020-01-01' })).toBe(
      'La fecha no puede ser pasada',
    );
  });

  it('rechaza horarios fuera del horario de atención', () => {
    for (const hora of ['15:00', '24:00', '21:30', '']) {
      expect(mensajeDe('horaInicio', { ...reservaValida, horaInicio: hora })).toBe(
        'Elegí un horario entre 16:00 y 23:00',
      );
    }
  });

  it('acepta el primer y el último turno del día', () => {
    expect(reservaInputSchema.safeParse({ ...reservaValida, horaInicio: '16:00' }).success).toBe(
      true,
    );
    expect(reservaInputSchema.safeParse({ ...reservaValida, horaInicio: '23:00' }).success).toBe(
      true,
    );
  });

  it('rechaza un nombre de un solo carácter', () => {
    expect(mensajeDe('nombreCliente', { ...reservaValida, nombreCliente: 'A' })).toBe(
      'El nombre debe tener entre 2 y 60 caracteres',
    );
  });

  it('rechaza un nombre de más de 60 caracteres', () => {
    expect(mensajeDe('nombreCliente', { ...reservaValida, nombreCliente: 'a'.repeat(61) })).toBe(
      'El nombre debe tener entre 2 y 60 caracteres',
    );
  });

  it('rechaza un teléfono con letras o con puntos', () => {
    expect(mensajeDe('telefono', { ...reservaValida, telefono: 'abcdefghi' })).toBe(
      'Ingresá un teléfono válido (solo números)',
    );
    expect(mensajeDe('telefono', { ...reservaValida, telefono: '12.345.678' })).toBe(
      'Ingresá un teléfono válido (solo números)',
    );
  });

  it('rechaza un teléfono demasiado corto', () => {
    expect(mensajeDe('telefono', { ...reservaValida, telefono: '1234567' })).toBe(
      'Ingresá un teléfono válido (solo números)',
    );
  });

  it('acepta un teléfono sin signo +', () => {
    expect(reservaInputSchema.safeParse({ ...reservaValida, telefono: '1122334455' }).success).toBe(
      true,
    );
  });
});

describe('reservaPatchSchema', () => {
  it('acepta cambiar solo el estado', () => {
    expect(reservaPatchSchema.safeParse({ estado: 'cancelada' }).success).toBe(true);
  });

  it('acepta cambiar solo la seña', () => {
    expect(reservaPatchSchema.safeParse({ estadoSena: 'pagada' }).success).toBe(true);
  });

  it('rechaza un cuerpo sin campos', () => {
    const resultado = reservaPatchSchema.safeParse({});
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('Ingresá al menos un campo para actualizar');
  });

  it('rechaza un estado desconocido', () => {
    const resultado = reservaPatchSchema.safeParse({ estado: 'borrada' });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('Estado no válido');
  });
});
