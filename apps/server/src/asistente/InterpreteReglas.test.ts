import { describe, expect, it } from 'vitest';

import type { ContextoInterpretacion } from './Interprete';
import { InterpreteReglas } from './InterpreteReglas';

const interprete = new InterpreteReglas();
const hoy = '2026-12-28';

const sinDatos: ContextoInterpretacion = { hoy, esperandoDatos: false };
const pidiendoDatos: ContextoInterpretacion = { hoy, esperandoDatos: true };

describe('InterpreteReglas — fecha', () => {
  it('entiende el ejemplo de la spec: "¿hay cancha mañana a las 21?"', async () => {
    const lectura = await interprete.interpretar('¿Hay cancha mañana a las 21?', sinDatos);
    expect(lectura.fecha).toBe('2026-12-29');
    expect(lectura.horaInicio).toBe('21:00');
  });

  it('entiende "hoy" y "pasado mañana"', async () => {
    expect((await interprete.interpretar('¿Hay cancha hoy a las 18?', sinDatos)).fecha).toBe(hoy);
    expect((await interprete.interpretar('¿Hay cancha pasado mañana?', sinDatos)).fecha).toBe(
      '2026-12-30',
    );
  });

  it('acepta una fecha ISO y no confunde sus dígitos con la hora', async () => {
    const lectura = await interprete.interpretar('¿Hay cancha el 2030-06-21?', sinDatos);
    expect(lectura.fecha).toBe('2030-06-21');
    expect(lectura.horaInicio).toBeUndefined();
  });

  it('no inventa fecha cuando el mensaje no la trae', async () => {
    const lectura = await interprete.interpretar('¿Tenés lugar a las 21?', sinDatos);
    expect(lectura.fecha).toBeUndefined();
    expect(lectura.horaInicio).toBe('21:00');
  });
});

describe('InterpreteReglas — hora', () => {
  it('lee horas con contexto, con formato y con "hs"', async () => {
    expect((await interprete.interpretar('a las 21', sinDatos)).horaInicio).toBe('21:00');
    expect((await interprete.interpretar('turno 18:30', sinDatos)).horaInicio).toBe('18:30');
    expect((await interprete.interpretar('quería las 20hs', sinDatos)).horaInicio).toBe('20:00');
    expect((await interprete.interpretar('mañana 22', sinDatos)).horaInicio).toBe('22:00');
  });

  it('lee horas fuera del horario para que el esquema compartido las rechace', async () => {
    const lectura = await interprete.interpretar('¿Hay cancha mañana a las 9?', sinDatos);
    expect(lectura.horaInicio).toBe('09:00');
  });
});

describe('InterpreteReglas — tipo de cancha y confirmación', () => {
  it('detecta fútbol 5 y fútbol 7 en todas sus formas', async () => {
    expect((await interprete.interpretar('de fútbol 7', sinDatos)).tipoCancha).toBe('futbol7');
    expect((await interprete.interpretar('futbol5', sinDatos)).tipoCancha).toBe('futbol5');
    expect((await interprete.interpretar('¿hay una f5?', sinDatos)).tipoCancha).toBe('futbol5');
    expect((await interprete.interpretar('¿tenés f7?', sinDatos)).tipoCancha).toBe('futbol7');
  });

  it('detecta confirmaciones', async () => {
    expect((await interprete.interpretar('sí', sinDatos)).confirmar).toBe(true);
    expect((await interprete.interpretar('Confirmo', sinDatos)).confirmar).toBe(true);
    expect(
      (await interprete.interpretar('no, mejor otro día', sinDatos)).confirmar,
    ).toBeUndefined();
  });

  it('devuelve una lectura vacía para un saludo', async () => {
    expect(await interprete.interpretar('hola, ¿qué tal?', sinDatos)).toEqual({});
  });
});

describe('InterpreteReglas — nombre y teléfono', () => {
  it('extrae nombre y teléfono solo cuando el asistente los pide', async () => {
    const lectura = await interprete.interpretar('Ana Pérez 11 9988 7766', pidiendoDatos);
    expect(lectura.nombreCliente).toBe('Ana Pérez');
    expect(lectura.telefono).toBe('1199887766');
  });

  it('si solo trae el teléfono, no inventa el nombre', async () => {
    const lectura = await interprete.interpretar('1199887766', pidiendoDatos);
    expect(lectura.telefono).toBe('1199887766');
    expect(lectura.nombreCliente).toBeUndefined();
  });

  it('ignora el contacto si el asistente no lo está pidiendo', async () => {
    const lectura = await interprete.interpretar('llamame al 1199887766', sinDatos);
    expect(lectura.telefono).toBeUndefined();
    expect(lectura.nombreCliente).toBeUndefined();
  });
});
