import type { NextFunction, Request, Response } from 'express';

/**
 * Retrasa cada respuesta `ms` milisegundos para que se puedan ver los
 * estados de carga en el cliente. Con `ms = 0` no retrasa nada.
 */
export function latencia(ms: number) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    if (ms <= 0) {
      next();
      return;
    }
    setTimeout(() => next(), ms);
  };
}
