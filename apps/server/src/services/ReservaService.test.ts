import { fechaDeHoy, listadoReservasQuerySchema, reservaInputSchema } from '@fulbito/shared';
import { describe, expect, it } from 'vitest';

import { ErrorApi } from '../errores';
import { ReservaRepositoryEnMemoria } from '../repository/ReservaRepositoryEnMemoria';
import { generarReservasSemilla } from '../repository/semillas';
import { ReservaService } from './ReservaService';

function crearServicio(): ReservaService {
  const repositorio = new ReservaRepositoryEnMemoria(generarReservasSemilla());
  return new ReservaService(repositorio);
}

/** Ejecuta una acción async y devuelve el `ErrorApi` que se esperaba. */
async function capturarError(accion: () => Promise<unknown>): Promise<ErrorApi> {
  try {
    await accion();
  } catch (error) {
    if (error instanceof ErrorApi) return error;
    throw error;
  }
  throw new Error('Se esperaba un ErrorApi y no se lanzó ninguno');
}

// Fecha futura fija que no se cruza con las reservas semilla.
const reservaValida = reservaInputSchema.parse({
  canchaId: 'cancha-1',
  fecha: '2030-06-10',
  horaInicio: '16:00',
  nombreCliente: 'Ana Torres',
  telefono: '1122334455',
});

describe('ReservaService', () => {
  it('lista solo las canchas activas', async () => {
    expect(await crearServicio().listarCanchas()).toHaveLength(3);
  });

  it('crea una reserva confirmada con la seña pendiente', async () => {
    const reserva = await crearServicio().crearReserva(reservaValida);
    expect(reserva.estado).toBe('confirmada');
    expect(reserva.estadoSena).toBe('pendiente');
    expect(reserva.id).toBeTruthy();
    expect(reserva.creadaEn).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('rechaza un turno ocupado con error 409 TURNO_OCUPADO', async () => {
    const servicio = crearServicio();
    await servicio.crearReserva(reservaValida);
    const error = await capturarError(() => servicio.crearReserva(reservaValida));
    expect(error.status).toBe(409);
    expect(error.codigo).toBe('TURNO_OCUPADO');
  });

  it('una reserva cancelada libera su turno', async () => {
    const servicio = crearServicio();
    const creada = await servicio.crearReserva(reservaValida);
    await servicio.actualizarReserva(creada.id, { estado: 'cancelada' });
    const otra = await servicio.crearReserva(reservaValida);
    expect(otra.estado).toBe('confirmada');
  });

  it('rechaza una cancha que no existe con error 404', async () => {
    const error = await capturarError(() =>
      crearServicio().crearReserva({ ...reservaValida, canchaId: 'cancha-inexistente' }),
    );
    expect(error.status).toBe(404);
    expect(error.codigo).toBe('CANCHA_NO_ENCONTRADA');
  });

  it('actualiza el estado y la seña de una reserva', async () => {
    const servicio = crearServicio();
    const creada = await servicio.crearReserva(reservaValida);
    const actualizada = await servicio.actualizarReserva(creada.id, { estadoSena: 'pagada' });
    expect(actualizada.estadoSena).toBe('pagada');
    expect(actualizada.estado).toBe('confirmada');
  });

  it('rechaza actualizar una reserva que no existe con error 404', async () => {
    const error = await capturarError(() =>
      crearServicio().actualizarReserva('no-existe', { estado: 'cancelada' }),
    );
    expect(error.status).toBe(404);
    expect(error.codigo).toBe('RESERVA_NO_ENCONTRADA');
  });

  it('marca como ocupado el turno de una reserva confirmada en la disponibilidad', async () => {
    const servicio = crearServicio();
    const ocupada = generarReservasSemilla().find((reserva) => reserva.estado === 'confirmada');
    expect(ocupada).toBeDefined();
    if (!ocupada) return;

    const disponibilidad = await servicio.obtenerDisponibilidad(ocupada.fecha, ocupada.canchaId);
    expect(disponibilidad.horarios).toHaveLength(8);
    const turnoOcupado = disponibilidad.horarios.find(
      (horario) => horario.hora === ocupada.horaInicio,
    );
    expect(turnoOcupado?.libre).toBe(false);
    expect(disponibilidad.horarios.some((horario) => horario.libre)).toBe(true);
  });

  it('rechaza la disponibilidad de una cancha que no existe con error 404', async () => {
    const error = await capturarError(() =>
      crearServicio().obtenerDisponibilidad('2030-06-10', 'cancha-inexistente'),
    );
    expect(error.status).toBe(404);
  });
});

describe('listarReservas', () => {
  const filtrosBase = listadoReservasQuerySchema.parse({});

  it('devuelve la primera página de 10 con el total completo', async () => {
    const resultado = await crearServicio().listarReservas(filtrosBase);
    expect(resultado.items).toHaveLength(10);
    expect(resultado.total).toBe(40);
    expect(resultado.pagina).toBe(1);
    expect(resultado.porPagina).toBe(10);
  });

  it('devuelve la segunda página sin repetir la primera', async () => {
    const servicio = crearServicio();
    const primera = await servicio.listarReservas(filtrosBase);
    const segunda = await servicio.listarReservas(listadoReservasQuerySchema.parse({ pagina: 2 }));
    expect(segunda.items).toHaveLength(10);
    expect(segunda.pagina).toBe(2);
    const idsPrimera = new Set(primera.items.map((reserva) => reserva.id));
    expect(segunda.items.every((reserva) => !idsPrimera.has(reserva.id))).toBe(true);
  });

  it('filtra por fecha', async () => {
    const resultado = await crearServicio().listarReservas(
      listadoReservasQuerySchema.parse({ fecha: fechaDeHoy() }),
    );
    expect(resultado.total).toBe(5);
    expect(resultado.items.every((reserva) => reserva.fecha === fechaDeHoy())).toBe(true);
  });

  it('filtra por cancha y por estado', async () => {
    const servicio = crearServicio();
    // El generador reparte 5 turnos por fecha: cancha 1 y 2 salen dos veces
    // por fecha (16 cada una) y la 3 una sola vez (8).
    expect(
      (await servicio.listarReservas(listadoReservasQuerySchema.parse({ canchaId: 'cancha-2' })))
        .total,
    ).toBe(16);
    const canceladas = await servicio.listarReservas(
      listadoReservasQuerySchema.parse({ estado: 'cancelada' }),
    );
    expect(canceladas.total).toBe(8);
    expect(canceladas.items.every((reserva) => reserva.estado === 'cancelada')).toBe(true);
  });

  it('busca por nombre del cliente sin distinguir mayúsculas', async () => {
    const servicio = crearServicio();
    expect(
      (await servicio.listarReservas(listadoReservasQuerySchema.parse({ q: 'LUCÍA' }))).total,
    ).toBeGreaterThan(0);
    const sinCoincidencias = await servicio.listarReservas(
      listadoReservasQuerySchema.parse({ q: 'zzzzz' }),
    );
    expect(sinCoincidencias.total).toBe(0);
    expect(sinCoincidencias.items).toHaveLength(0);
  });

  it('ordena de fecha más cercana a más lejana', async () => {
    const items = (await crearServicio().listarReservas(filtrosBase)).items;
    const fechas = items.map((reserva) => reserva.fecha);
    expect(fechas).toEqual([...fechas].sort());
  });
});
