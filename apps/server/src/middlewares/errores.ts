import type { ErrorValidacion } from '@fulbito/shared';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

import { ErrorApi } from '../errores';

/**
 * Manejador de errores central (siempre el último middleware).
 * Convierte los tres tipos de error posibles en la respuesta de la API:
 *
 * - `ErrorApi`  → su estado y su código (`{ codigo, mensaje }`);
 * - `ZodError`  → `400` `{ codigo: "VALIDACION", errores: [...] }` con los
 *   mensajes exactos del esquema compartido;
 * - cualquier otro → `500` `{ codigo: "ERROR_INTERNO", mensaje }`.
 */
export function manejarErrores(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ErrorApi) {
    res.status(error.status).json({ codigo: error.codigo, mensaje: error.message });
    return;
  }

  if (error instanceof ZodError) {
    const errores: ErrorValidacion[] = error.issues.map((issue) => ({
      campo: issue.path.length > 0 ? String(issue.path[0]) : 'cuerpo',
      mensaje: issue.message,
    }));
    res.status(400).json({ codigo: 'VALIDACION', errores });
    return;
  }

  console.error('Error inesperado:', error);
  res.status(500).json({ codigo: 'ERROR_INTERNO', mensaje: 'Error interno del servidor' });
}
