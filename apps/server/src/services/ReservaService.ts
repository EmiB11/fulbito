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
 */
export class ReservaService {
  constructor(
    private readonly repositorio: ReservaRepository,
    private readonly canchas: readonly Cancha[],
  ) {}

  /** Canchas activas del catálogo. */
  listarCanchas(): Cancha[] {
    return this.canchas.filter((cancha) => cancha.activa);
  }

  /** Turnos libres y ocupados de una cancha en una fecha dada. */
  obtenerDisponibilidad(fecha: string, canchaId: string): Disponibilidad {
    const cancha = this.buscarCancha(canchaId);
    const horarios = HORARIOS.map((hora) => ({
      hora,
      libre: !this.repositorio.hayConfirmada(canchaId, fecha, hora),
    }));
    return { fecha, canchaId: cancha.id, horarios };
  }

  /** Listado filtrado, buscado y paginado para el panel. */
  listarReservas(filtros: ListadoReservasQuery): ListadoReservas {
    let reservas = this.repositorio.todas();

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
  crearReserva(datos: ReservaInput): Reserva {
    const cancha = this.buscarCancha(datos.canchaId);

    // Regla: no pueden existir dos reservas confirmadas para el mismo turno.
    // Una reserva cancelada libera el turno (por eso se filtra por estado).
    if (this.repositorio.hayConfirmada(cancha.id, datos.fecha, datos.horaInicio)) {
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

    this.repositorio.agregar(reserva);
    return reserva;
  }

  /** Actualiza el estado y/o la seña de una reserva existente. */
  actualizarReserva(id: string, cambios: ReservaPatch): Reserva {
    const reserva = this.repositorio.porId(id);
    if (!reserva) {
      throw new ErrorApi(404, 'RESERVA_NO_ENCONTRADA', 'No encontramos esa reserva');
    }

    const actualizada: Reserva = {
      ...reserva,
      estado: cambios.estado ?? reserva.estado,
      estadoSena: cambios.estadoSena ?? reserva.estadoSena,
    };

    this.repositorio.reemplazar(actualizada);
    return actualizada;
  }

  private buscarCancha(canchaId: string): Cancha {
    const cancha = this.canchas.find((posible) => posible.id === canchaId && posible.activa);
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
