import {
  asistenteMensajeSchema,
  disponibilidadQuerySchema,
  listadoReservasQuerySchema,
  reservaInputSchema,
  reservaPatchSchema,
} from '@fulbito/shared';
import { Router } from 'express';

import type { AsistenteService } from '../asistente/AsistenteService';
import { crearAsistenteController } from '../controllers/asistenteController';
import { crearCanchasController } from '../controllers/canchasController';
import { crearDisponibilidadController } from '../controllers/disponibilidadController';
import { crearReservasController } from '../controllers/reservasController';
import { validar } from '../middlewares/validar';
import type { ReservaService } from '../services/ReservaService';

/**
 * Rutas de la API (`/api`). Cada petición pasa por el middleware de
 * validación con el esquema compartido antes de llegar a su controlador:
 * la capa HTTP nunca ve datos sin validar.
 */
export function crearRutas(
  servicio: ReservaService,
  asistente: AsistenteService,
  opciones: { simularFallo: boolean },
): Router {
  const router = Router();

  const canchas = crearCanchasController(servicio);
  const disponibilidad = crearDisponibilidadController(servicio);
  const reservas = crearReservasController(servicio, opciones);
  const asistenteController = crearAsistenteController(asistente);

  router.get('/canchas', canchas.listar);
  router.get(
    '/disponibilidad',
    validar(disponibilidadQuerySchema, 'query'),
    disponibilidad.obtener,
  );
  router.get('/reservas', validar(listadoReservasQuerySchema, 'query'), reservas.listar);
  router.post('/reservas', validar(reservaInputSchema, 'body'), reservas.crear);
  router.patch('/reservas/:id', validar(reservaPatchSchema, 'body'), reservas.actualizar);
  router.post(
    '/asistente/mensaje',
    validar(asistenteMensajeSchema, 'body'),
    asistenteController.mensaje,
  );

  return router;
}
