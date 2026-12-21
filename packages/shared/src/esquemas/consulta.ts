import { z } from 'zod';

import { ESTADOS_RESERVA, POR_PAGINA_DEFECTO } from '../constantes';
import { esFechaReal } from '../fechas';

const MENSAJE_FECHA_INVALIDA = 'Ingresá una fecha válida';
const MENSAJE_CANCHA = 'Elegí una cancha';
const MENSAJE_PAGINA = 'La página debe ser un número mayor a 0';

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Un parámetro de consulta vacío (`?fecha=`) se trata como si no viniera. */
function parametroVacio(valor: unknown): unknown {
  return valor === '' ? undefined : valor;
}

const enteroPositivo = (mensaje: string, defecto: number) =>
  z.preprocess(
    parametroVacio,
    z.coerce
      .number({ error: () => ({ message: mensaje }) })
      .int(mensaje)
      .min(1, mensaje)
      .default(defecto),
  );

/** Parámetros de `GET /api/reservas` (filtros, búsqueda y paginación del panel). */
export const listadoReservasQuerySchema = z.object({
  fecha: z.preprocess(
    parametroVacio,
    z
      .string({ error: () => ({ message: MENSAJE_FECHA_INVALIDA }) })
      .trim()
      .regex(RE_FECHA, MENSAJE_FECHA_INVALIDA)
      .optional(),
  ),
  canchaId: z.preprocess(
    parametroVacio,
    z
      .string({ error: () => ({ message: MENSAJE_CANCHA }) })
      .trim()
      .min(1, MENSAJE_CANCHA)
      .optional(),
  ),
  estado: z.preprocess(
    parametroVacio,
    z.enum(ESTADOS_RESERVA, { error: () => ({ message: 'Estado no válido' }) }).optional(),
  ),
  q: z.preprocess(
    parametroVacio,
    z
      .string({ error: () => ({ message: 'La búsqueda debe tener hasta 60 caracteres' }) })
      .trim()
      .max(60, 'La búsqueda debe tener hasta 60 caracteres')
      .optional(),
  ),
  pagina: enteroPositivo(MENSAJE_PAGINA, 1),
  porPagina: enteroPositivo(
    'La cantidad por página debe ser un número mayor a 0',
    POR_PAGINA_DEFECTO,
  ),
});

export type ListadoReservasQuery = z.infer<typeof listadoReservasQuerySchema>;

/** Parámetros de `GET /api/disponibilidad` (horarios de una cancha en una fecha). */
export const disponibilidadQuerySchema = z.object({
  fecha: z
    .string({ error: () => ({ message: MENSAJE_FECHA_INVALIDA }) })
    .trim()
    .superRefine((fecha, contexto) => {
      // Un solo mensaje por campo: si el formato ya falló, no seguimos revisando.
      if (!RE_FECHA.test(fecha) || !esFechaReal(fecha)) {
        contexto.addIssue({ code: 'custom', message: MENSAJE_FECHA_INVALIDA });
      }
    }),
  canchaId: z
    .string({ error: () => ({ message: MENSAJE_CANCHA }) })
    .trim()
    .min(1, MENSAJE_CANCHA),
});

export type DisponibilidadQuery = z.infer<typeof disponibilidadQuerySchema>;
