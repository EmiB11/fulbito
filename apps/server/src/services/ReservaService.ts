import { randomUUID } from 'node:crypto';

import {
  type Cancha,
  type Disponibilidad,
  type ListadoReservas,
  type ListadoReservasQuery,
  type Reserva,
  type ReservaInput,
  type ReservaPatch,
  HORARIOS,
} from '@fulbito/shared';

import { ErrorApi } from '../errores';
import type { ReservaRepository } from '../repository/ReservaRepository';

/**
 * Reglas de negocio de las reservas.
 *
 * Recibe datos ya validados por el esquema compartido (el middleware de la
 * API se encarga de eso) y lanza `ErrorApi` cuando algo no se puede hacer.
 * El acceso a los datos es asíncrono: por debajo puede estar PostgreSQL o
 * el repositorio en memoria.
 */
export class ReservaService {
  constructor(private readonly repositorio: ReservaRepository) {}

  /** Canchas activas del catálogo. */
  async listarCanchas(): Promise<Cancha[]> {
    const canchas = await this.repositorio.canchas();
    return canchas.filter((cancha) => cancha.activa);
  }

  /** Turnos libres y ocupados de una cancha en una fecha dada. */
  async obtenerDisponibilidad(fecha: string, canchaId: string): Promise<Disponibilidad> {
    const cancha = await this.buscarCancha(canchaId);
    const horarios = await Promise.all(
      HORARIOS.map(async (hora) => ({
        hora,
        libre: !(await this.repositorio.hayConfirmada(cancha.id, fecha, hora)),
      })),
    );
    return { fecha, canchaId: cancha.id, horarios };
  }

  /** Listado filtrado, buscado y paginado para el panel. */
  async listarReservas(filtros: ListadoReservasQuery): Promise<ListadoReservas> {
    let reservas = await this.repositorio.todas();

    if (filtros.fecha !== undefined) {
      reservas = reservas.filter((reserva) => reserva.fecha === filtros.fecha);
    }
    if (filtros.canchaId !== undefined) {
      reservas = reservas.filter((reserva) => reserva.canchaId === filtros.canchaId);
    }
    if (filtros.estado !== undefined) {
      reservas = reservas.filter((reserva) => reserva.estado === filtros.estado);
    }
    if (filtros.q !== undefined) {
      const busqueda = filtros.q.toLowerCase();
      reservas = reservas.filter((reserva) =>
        reserva.nombreCliente.toLowerCase().includes(busqueda),
      );
    }

    reservas.sort(compararPorFechaYHora);

    const total = reservas.length;
    const inicio = (filtros.pagina - 1) * filtros.porPagina;
    const items = reservas.slice(inicio, inicio + filtros.porPagina);

    return { items, total, pagina: filtros.pagina, porPagina: filtros.porPagina };
  }

  /** Crea una reserva confirmada con la seña pendiente. */
  async crearReserva(datos: ReservaInput): Promise<Reserva> {
    const cancha = await this.buscarCancha(datos.canchaId);

    // Regla: no pueden existir dos reservas confirmadas para el mismo turno.
    // Una reserva cancelada libera el turno (por eso se filtra por estado).
    if (await this.repositorio.hayConfirmada(cancha.id, datos.fecha, datos.horaInicio)) {
      throw new ErrorApi(409, 'TURNO_OCUPADO', 'Ese horario ya está reservado');
    }

    const reserva: Reserva = {
      id: randomUUID(),
      canchaId: cancha.id,
      fecha: datos.fecha,
      horaInicio: datos.horaInicio,
      nombreCliente: datos.nombreCliente,
      telefono: datos.telefono,
      estado: 'confirmada',
      estadoSena: 'pendiente',
      creadaEn: new Date().toISOString(),
    };

    await this.repositorio.agregar(reserva);
    return reserva;
  }

  /** Actualiza el estado y/o la seña de una reserva existente. */
  async actualizarReserva(id: string, cambios: ReservaPatch): Promise<Reserva> {
    const reserva = await this.repositorio.porId(id);
    if (!reserva) {
      throw new ErrorApi(404, 'RESERVA_NO_ENCONTRADA', 'No encontramos esa reserva');
    }

    const actualizada: Reserva = {
      ...reserva,
      estado: cambios.estado ?? reserva.estado,
      estadoSena: cambios.estadoSena ?? reserva.estadoSena,
    };

    await this.repositorio.reemplazar(actualizada);
    return actualizada;
  }

  private async buscarCancha(canchaId: string): Promise<Cancha> {
    const canchas = await this.repositorio.canchas();
    const cancha = canchas.find((posible) => posible.id === canchaId && posible.activa);
    if (!cancha) {
      throw new ErrorApi(404, 'CANCHA_NO_ENCONTRADA', 'No encontramos esa cancha');
    }
    return cancha;
  }
}

/** Orden del panel: fechas más cercanas primero y, dentro de la fecha, horas más tempranas. */
function compararPorFechaYHora(a: Reserva, b: Reserva): number {
  if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
  if (a.horaInicio !== b.horaInicio) return a.horaInicio < b.horaInicio ? -1 : 1;
  return a.id < b.id ? -1 : 1;
}
