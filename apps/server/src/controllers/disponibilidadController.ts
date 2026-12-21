import type { DisponibilidadQuery } from '@fulbito/shared';
import type { Request, Response } from 'express';

import { datosValidados } from '../middlewares/validar';
import type { ReservaService } from '../services/ReservaService';

export function crearDisponibilidadController(servicio: ReservaService) {
  return {
    /** `GET /api/disponibilidad` → turnos libres y ocupados de la cancha. */
    obtener(_req: Request, res: Response): void {
      const { fecha, canchaId } = datosValidados<DisponibilidadQuery>(res);
      res.json(servicio.obtenerDisponibilidad(fecha, canchaId));
    },
  };
}
