import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ContextoInterpretacion } from './Interprete';
import { InterpreteLlm } from './InterpreteLlm';

const hoy = '2026-12-28';
const contexto: ContextoInterpretacion = { hoy, esperandoDatos: false };
const contextoConDatos: ContextoInterpretacion = { hoy, esperandoDatos: true };

/** Respuesta simulada del LLM con el contenido JSON indicado. */
function respuestaLlm(contenido: string, ok = true): unknown {
  return { ok, json: async () => ({ choices: [{ message: { content: contenido } }] }) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('InterpreteLlm', () => {
  it('devuelve la lectura que arma el LLM', async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValue(
        respuestaLlm('{"fecha":"2030-06-10","horaInicio":"21:00","tipoCancha":"futbol5"}'),
      );
    vi.stubGlobal('fetch', fetchFalso);

    const interprete = new InterpreteLlm('clave-de-prueba');
    const lectura = await interprete.interpretar('¿Hay cancha el 2030-06-10 a las 21?', contexto);

    expect(lectura).toEqual({ fecha: '2030-06-10', horaInicio: '21:00', tipoCancha: 'futbol5' });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('si la API falla, cae a las reglas sin API externa', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }),
    );

    const interprete = new InterpreteLlm('clave-mala');
    const lectura = await interprete.interpretar('¿Hay cancha mañana a las 21?', contexto);

    expect(lectura.fecha).toBe('2026-12-29');
    expect(lectura.horaInicio).toBe('21:00');
  });

  it('si el LLM devuelve datos inválidos, cae a las reglas', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(respuestaLlm('{"fecha":"mañana","horaInicio":"tarde"}')),
    );

    const interprete = new InterpreteLlm('clave-de-prueba');
    const lectura = await interprete.interpretar('¿Hay cancha mañana a las 21?', contexto);

    expect(lectura.fecha).toBe('2026-12-29');
    expect(lectura.horaInicio).toBe('21:00');
  });

  it('si la respuesta no es JSON, cae a las reglas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('red caída')));

    const interprete = new InterpreteLlm('clave-de-prueba');
    const lectura = await interprete.interpretar('mañana a las 21', contexto);

    expect(lectura.fecha).toBe('2026-12-29');
  });

  it('descarta nombre y teléfono si el asistente no los está pidiendo', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(respuestaLlm('{"nombreCliente":"Ana Pérez","telefono":"1199887766"}')),
    );

    const interprete = new InterpreteLlm('clave-de-prueba');
    const lectura = await interprete.interpretar('Ana Pérez 1199887766', contexto);

    expect(lectura).toEqual({});
  });

  it('acepta nombre y teléfono cuando el asistente los pide', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(respuestaLlm('{"nombreCliente":"Ana Pérez","telefono":"1199887766"}')),
    );

    const interprete = new InterpreteLlm('clave-de-prueba');
    const lectura = await interprete.interpretar('Ana Pérez 1199887766', contextoConDatos);

    expect(lectura).toEqual({ nombreCliente: 'Ana Pérez', telefono: '1199887766' });
  });
});
