import { describe, expect, it } from 'vitest';

import { asistenteMensajeSchema, interpretacionSchema } from './asistente';

describe('asistenteMensajeSchema', () => {
  it('acepta un mensaje de chat válido', () => {
    const resultado = asistenteMensajeSchema.safeParse({
      sesionId: '3f1a2b3c-0000-4000-8000-000000000001',
      mensaje: '¿Hay cancha mañana a las 21?',
    });
    expect(resultado.success).toBe(true);
  });

  it('recorta el mensaje antes de validarlo', () => {
    const resultado = asistenteMensajeSchema.safeParse({
      sesionId: 'sesion-1234',
      mensaje: '   hola   ',
    });
    expect(resultado.success).toBe(true);
    if (resultado.success) expect(resultado.data.mensaje).toBe('hola');
  });

  it('rechaza un mensaje vacío con el mismo texto que el resto de la app', () => {
    const resultado = asistenteMensajeSchema.safeParse({ sesionId: 'sesion-1234', mensaje: '   ' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe(
        'Escribí un mensaje (entre 1 y 500 caracteres)',
      );
    }
  });

  it('rechaza un mensaje de más de 500 caracteres', () => {
    const resultado = asistenteMensajeSchema.safeParse({
      sesionId: 'sesion-1234',
      mensaje: 'a'.repeat(501),
    });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe(
        'Escribí un mensaje (entre 1 y 500 caracteres)',
      );
    }
  });

  it('rechaza un identificador de sesión inválido', () => {
    const resultado = asistenteMensajeSchema.safeParse({ sesionId: 'x', mensaje: 'hola' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe('Ingresá un identificador de sesión válido');
    }
  });
});

describe('interpretacionSchema', () => {
  it('acepta una lectura parcial: solo fecha y hora', () => {
    const resultado = interpretacionSchema.safeParse({ fecha: '2030-06-10', horaInicio: '21:00' });
    expect(resultado.success).toBe(true);
  });

  it('acepta los tres campos del texto libre del ejemplo de la spec', () => {
    const resultado = interpretacionSchema.safeParse({
      fecha: '2030-06-10',
      horaInicio: '21:00',
      tipoCancha: 'futbol5',
    });
    expect(resultado.success).toBe(true);
  });

  it('acepta confirmación, nombre y teléfono', () => {
    const resultado = interpretacionSchema.safeParse({
      confirmar: true,
      nombreCliente: 'Ana Pérez',
      telefono: '1199887766',
    });
    expect(resultado.success).toBe(true);
  });

  it('rechaza una fecha pasada con el mensaje del esquema de reserva', () => {
    const resultado = interpretacionSchema.safeParse({ fecha: '2020-01-01' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe('La fecha no puede ser pasada');
    }
  });

  it('rechaza una hora fuera de los turnos con el mensaje del esquema de reserva', () => {
    const resultado = interpretacionSchema.safeParse({ horaInicio: '12:00' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe('Elegí un horario entre 16:00 y 23:00');
    }
  });

  it('rechaza un tipo de cancha desconocido', () => {
    const resultado = interpretacionSchema.safeParse({ tipoCancha: 'futbol11' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe('Elegí una cancha (fútbol 5 o fútbol 7)');
    }
  });

  it('rechaza un teléfono inválido con el mensaje del esquema de reserva', () => {
    const resultado = interpretacionSchema.safeParse({ telefono: 'abc' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe('Ingresá un teléfono válido (solo números)');
    }
  });

  it('rechaza un nombre demasiado corto', () => {
    const resultado = interpretacionSchema.safeParse({ nombreCliente: 'A' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe(
        'El nombre debe tener entre 2 y 60 caracteres',
      );
    }
  });
});
