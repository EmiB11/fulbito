import type { ListadoReservasQuery, ReservaInput, ReservaPatch } from '@fulbito/shared';
import type { NextFunction, Request, Response } from 'express';

import { ErrorApi } from '../errores';
import { datosValidados } from '../middlewares/validar';
import type { ReservaService } from '../services/ReservaService';

export type OpcionesReservas = {
  /** Si es `true`, `PATCH /api/reservas/:id` responde 500. */
  simularFallo: boolean;
};

export function crearReservasController(servicio: ReservaService, opciones: OpcionesReservas) {
  return {
    /** `GET /api/reservas` → listado filtrado, buscado y paginado. */
    async listar(_req: Request, res: Response): Promise<void> {
      const filtros = datosValidados<ListadoReservasQuery>(res);
      res.json(await servicio.listarReservas(filtros));
    },

    /** `POST /api/reservas` → crea una reserva (201). */
    async crear(_req: Request, res: Response): Promise<void> {
      const datos = datosValidados<ReservaInput>(res);
      res.status(201).json(await servicio.crearReserva(datos));
    },

    /** `PATCH /api/reservas/:id` → actualiza estado y/o seña. */
    async actualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
      // Forma documentada de provocar el fallo del punto 3 del núcleo:
      // SIMULAR_FALLO=true hace que cualquier PATCH falle a propósito.
      if (opciones.simularFallo) {
        next(new ErrorApi(500, 'ERROR_INTERNO', 'No se pudo guardar el cambio. Probá de nuevo.'));
        return;
      }

      // En la práctica el parámetro siempre es un string; si viniera raro,
      // el servicio responde 404 RESERVA_NO_ENCONTRADA con id vacío.
      const id = typeof req.params.id === 'string' ? req.params.id : '';
      const cambios = datosValidados<ReservaPatch>(res);
      res.json(await servicio.actualizarReserva(id, cambios));
    },
  };
}
