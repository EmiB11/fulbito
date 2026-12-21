import { describe, expect, it } from 'vitest';

import { disponibilidadQuerySchema, listadoReservasQuerySchema } from './consulta';

describe('listadoReservasQuerySchema', () => {
  it('aplica los valores por defecto de paginación', () => {
    const resultado = listadoReservasQuerySchema.safeParse({});
    expect(resultado.success).toBe(true);
    if (!resultado.success) return;
    expect(resultado.data.pagina).toBe(1);
    expect(resultado.data.porPagina).toBe(10);
  });

  it('trata los parámetros vacíos como ausentes', () => {
    const resultado = listadoReservasQuerySchema.safeParse({
      fecha: '',
      canchaId: '',
      estado: '',
      q: '',
      pagina: '',
      porPagina: '',
    });
    expect(resultado.success).toBe(true);
    if (!resultado.success) return;
    expect(resultado.data.fecha).toBeUndefined();
    expect(resultado.data.canchaId).toBeUndefined();
    expect(resultado.data.estado).toBeUndefined();
    expect(resultado.data.q).toBeUndefined();
    expect(resultado.data.pagina).toBe(1);
    expect(resultado.data.porPagina).toBe(10);
  });

  it('convierte los parámetros numéricos de la URL', () => {
    const resultado = listadoReservasQuerySchema.safeParse({ pagina: '3', porPagina: '25' });
    expect(resultado.success).toBe(true);
    if (!resultado.success) return;
    expect(resultado.data.pagina).toBe(3);
    expect(resultado.data.porPagina).toBe(25);
  });

  it('rechaza una página que no es número', () => {
    const resultado = listadoReservasQuerySchema.safeParse({ pagina: 'abc' });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('La página debe ser un número mayor a 0');
  });

  it('rechaza una página menor a uno', () => {
    const resultado = listadoReservasQuerySchema.safeParse({ pagina: '0' });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('La página debe ser un número mayor a 0');
  });

  it('rechaza un estado que no existe', () => {
    const resultado = listadoReservasQuerySchema.safeParse({ estado: 'borrada' });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('Estado no válido');
  });

  it('rechaza una fecha mal formada', () => {
    const resultado = listadoReservasQuerySchema.safeParse({ fecha: '2030/01/15' });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('Ingresá una fecha válida');
  });

  it('acepta los filtros válidos y recorta la búsqueda', () => {
    const resultado = listadoReservasQuerySchema.safeParse({
      fecha: '2030-01-15',
      canchaId: 'cancha-2',
      estado: 'confirmada',
      q: '  juan  ',
    });
    expect(resultado.success).toBe(true);
    if (!resultado.success) return;
    expect(resultado.data.q).toBe('juan');
    expect(resultado.data.estado).toBe('confirmada');
  });

  it('rechaza una búsqueda demasiado larga', () => {
    const resultado = listadoReservasQuerySchema.safeParse({ q: 'a'.repeat(61) });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('La búsqueda debe tener hasta 60 caracteres');
  });
});

describe('disponibilidadQuerySchema', () => {
  it('acepta una fecha y una cancha válidas', () => {
    expect(
      disponibilidadQuerySchema.safeParse({ fecha: '2030-01-15', canchaId: 'cancha-1' }).success,
    ).toBe(true);
  });

  it('exige la fecha y la cancha con mensajes en español', () => {
    const sinFecha = disponibilidadQuerySchema.safeParse({ canchaId: 'cancha-1' });
    expect(sinFecha.success).toBe(false);
    if (!sinFecha.success) {
      expect(sinFecha.error.issues[0]?.message).toBe('Ingresá una fecha válida');
    }

    const sinCancha = disponibilidadQuerySchema.safeParse({ fecha: '2030-01-15' });
    expect(sinCancha.success).toBe(false);
    if (!sinCancha.success) {
      expect(sinCancha.error.issues[0]?.message).toBe('Elegí una cancha');
    }
  });

  it('rechaza una fecha inexistente en el calendario', () => {
    const resultado = disponibilidadQuerySchema.safeParse({
      fecha: '2030-02-30',
      canchaId: 'cancha-1',
    });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(resultado.error.issues[0]?.message).toBe('Ingresá una fecha válida');
  });
});
