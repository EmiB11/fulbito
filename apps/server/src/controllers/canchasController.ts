import type { Request, Response } from 'express';

import type { ReservaService } from '../services/ReservaService';

export function crearCanchasController(servicio: ReservaService) {
  return {
    /** `GET /api/canchas` → catálogo de canchas activas. */
    listar(_req: Request, res: Response): void {
      res.json(servicio.listarCanchas());
    },
  };
}
