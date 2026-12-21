import { fechaDeHoy, listadoReservasQuerySchema, reservaInputSchema } from '@fulbito/shared';
import { describe, expect, it } from 'vitest';

import { ErrorApi } from '../errores';
import { ReservaRepositoryEnMemoria } from '../repository/ReservaRepositoryEnMemoria';
import { CANCHAS, generarReservasSemilla } from '../repository/semillas';
import { ReservaService } from './ReservaService';

function crearServicio(): ReservaService {
  const repositorio = new ReservaRepositoryEnMemoria(generarReservasSemilla());
  return new ReservaService(repositorio, CANCHAS);
}

/** Ejecuta una acción y devuelve el `ErrorApi` que se esperaba. */
function capturarError(accion: () => unknown): ErrorApi {
  try {
    accion();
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
  it('lista solo las canchas activas', () => {
    expect(crearServicio().listarCanchas()).toHaveLength(3);
  });

  it('crea una reserva confirmada con la seña pendiente', () => {
    const reserva = crearServicio().crearReserva(reservaValida);
    expect(reserva.estado).toBe('confirmada');
    expect(reserva.estadoSena).toBe('pendiente');
    expect(reserva.id).toBeTruthy();
    expect(reserva.creadaEn).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('rechaza un turno ocupado con error 409 TURNO_OCUPADO', () => {
    const servicio = crearServicio();
    servicio.crearReserva(reservaValida);
    const error = capturarError(() => servicio.crearReserva(reservaValida));
    expect(error.status).toBe(409);
    expect(error.codigo).toBe('TURNO_OCUPADO');
  });

  it('una reserva cancelada libera su turno', () => {
    const servicio = crearServicio();
    const creada = servicio.crearReserva(reservaValida);
    servicio.actualizarReserva(creada.id, { estado: 'cancelada' });
    const otra = servicio.crearReserva(reservaValida);
    expect(otra.estado).toBe('confirmada');
  });

  it('rechaza una cancha que no existe con error 404', () => {
    const error = capturarError(() =>
      crearServicio().crearReserva({ ...reservaValida, canchaId: 'cancha-inexistente' }),
    );
    expect(error.status).toBe(404);
    expect(error.codigo).toBe('CANCHA_NO_ENCONTRADA');
  });

  it('actualiza el estado y la seña de una reserva', () => {
    const servicio = crearServicio();
    const creada = servicio.crearReserva(reservaValida);
    const actualizada = servicio.actualizarReserva(creada.id, { estadoSena: 'pagada' });
    expect(actualizada.estadoSena).toBe('pagada');
    expect(actualizada.estado).toBe('confirmada');
  });

  it('rechaza actualizar una reserva que no existe con error 404', () => {
    const error = capturarError(() =>
      crearServicio().actualizarReserva('no-existe', { estado: 'cancelada' }),
    );
    expect(error.status).toBe(404);
    expect(error.codigo).toBe('RESERVA_NO_ENCONTRADA');
  });

  it('marca como ocupado el turno de una reserva confirmada en la disponibilidad', () => {
    const servicio = crearServicio();
    const ocupada = generarReservasSemilla().find((reserva) => reserva.estado === 'confirmada');
    expect(ocupada).toBeDefined();
    if (!ocupada) return;

    const disponibilidad = servicio.obtenerDisponibilidad(ocupada.fecha, ocupada.canchaId);
    expect(disponibilidad.horarios).toHaveLength(8);
    const turnoOcupado = disponibilidad.horarios.find(
      (horario) => horario.hora === ocupada.horaInicio,
    );
    expect(turnoOcupado?.libre).toBe(false);
    expect(disponibilidad.horarios.some((horario) => horario.libre)).toBe(true);
  });

  it('rechaza la disponibilidad de una cancha que no existe con error 404', () => {
    const error = capturarError(() =>
      crearServicio().obtenerDisponibilidad('2030-06-10', 'cancha-inexistente'),
    );
    expect(error.status).toBe(404);
  });
});

describe('listarReservas', () => {
  const filtrosBase = listadoReservasQuerySchema.parse({});

  it('devuelve la primera página de 10 con el total completo', () => {
    const resultado = crearServicio().listarReservas(filtrosBase);
    expect(resultado.items).toHaveLength(10);
    expect(resultado.total).toBe(40);
    expect(resultado.pagina).toBe(1);
    expect(resultado.porPagina).toBe(10);
  });

  it('devuelve la segunda página sin repetir la primera', () => {
    const servicio = crearServicio();
    const primera = servicio.listarReservas(filtrosBase);
    const segunda = servicio.listarReservas(listadoReservasQuerySchema.parse({ pagina: 2 }));
    expect(segunda.items).toHaveLength(10);
    expect(segunda.pagina).toBe(2);
    const idsPrimera = new Set(primera.items.map((reserva) => reserva.id));
    expect(segunda.items.every((reserva) => !idsPrimera.has(reserva.id))).toBe(true);
  });

  it('filtra por fecha', () => {
    const resultado = crearServicio().listarReservas(
      listadoReservasQuerySchema.parse({ fecha: fechaDeHoy() }),
    );
    expect(resultado.total).toBe(5);
    expect(resultado.items.every((reserva) => reserva.fecha === fechaDeHoy())).toBe(true);
  });

  it('filtra por cancha y por estado', () => {
    const servicio = crearServicio();
    // El generador reparte 5 turnos por fecha: cancha 1 y 2 salen dos veces
    // por fecha (16 cada una) y la 3 una sola vez (8).
    expect(
      servicio.listarReservas(listadoReservasQuerySchema.parse({ canchaId: 'cancha-2' })).total,
    ).toBe(16);
    const canceladas = servicio.listarReservas(
      listadoReservasQuerySchema.parse({ estado: 'cancelada' }),
    );
    expect(canceladas.total).toBe(8);
    expect(canceladas.items.every((reserva) => reserva.estado === 'cancelada')).toBe(true);
  });

  it('busca por nombre del cliente sin distinguir mayúsculas', () => {
    const servicio = crearServicio();
    expect(
      servicio.listarReservas(listadoReservasQuerySchema.parse({ q: 'LUCÍA' })).total,
    ).toBeGreaterThan(0);
    const sinCoincidencias = servicio.listarReservas(
      listadoReservasQuerySchema.parse({ q: 'zzzzz' }),
    );
    expect(sinCoincidencias.total).toBe(0);
    expect(sinCoincidencias.items).toHaveLength(0);
  });

  it('ordena de fecha más cercana a más lejana', () => {
    const items = crearServicio().listarReservas(filtrosBase).items;
    const fechas = items.map((reserva) => reserva.fecha);
    expect(fechas).toEqual([...fechas].sort());
  });
});
