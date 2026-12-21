import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

/**
 * Middleware de validación genérico: recibe un esquema Zod y un origen
 * (`body` o `query`).
 *
 * - Si el dato no pasa el esquema, delega el `ZodError` en el manejador
 *   central, que responde `400 VALIDACION` con `errores[]`.
 * - Si pasa, guarda el resultado (ya tipado y normalizado) en `res.locals`
 *   para que el controlador lo lea con `datosValidados`.
 */
export function validar(esquema: ZodType, origen: 'body' | 'query') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const datos = origen === 'body' ? req.body : req.query;
    const resultado = esquema.safeParse(datos);

    if (!resultado.success) {
      next(resultado.error);
      return;
    }

    res.locals.datos = resultado.data;
    next();
  };
}

/** Lee los datos que dejó `validar` en la respuesta, con el tipo esperado. */
export function datosValidados<T>(res: Response): T {
  return res.locals.datos as T;
}
