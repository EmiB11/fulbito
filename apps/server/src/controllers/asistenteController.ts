import type { AsistenteMensaje, AsistenteRespuesta } from '@fulbito/shared';
import type { Request, Response } from 'express';

import type { AsistenteService } from '../asistente/AsistenteService';
import { datosValidados } from '../middlewares/validar';

export function crearAsistenteController(asistente: AsistenteService) {
  return {
    /** `POST /api/asistente/mensaje` → mensaje del chat y respuesta del asistente. */
    async mensaje(_req: Request, res: Response): Promise<void> {
      const { sesionId, mensaje } = datosValidados<AsistenteMensaje>(res);
      const respuesta: AsistenteRespuesta = await asistente.responder(sesionId, mensaje);
      res.json(respuesta);
    },
  };
}
