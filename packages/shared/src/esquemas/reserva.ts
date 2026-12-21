import { z } from 'zod';

import { ESTADOS_RESERVA, ESTADOS_SENA, HORARIOS } from '../constantes';
import { esFechaReal, fechaDeHoy } from '../fechas';

// Los mensajes viven únicamente acá: el formulario y el servidor los leen
// del mismo esquema, así el cliente y la API responden exactamente igual.
const MENSAJE_CANCHA = 'Elegí una cancha';
const MENSAJE_FECHA_INVALIDA = 'Ingresá una fecha válida';
const MENSAJE_FECHA_PASADA = 'La fecha no puede ser pasada';
const MENSAJE_HORARIO = 'Elegí un horario entre 16:00 y 23:00';
const MENSAJE_NOMBRE = 'El nombre debe tener entre 2 y 60 caracteres';
const MENSAJE_TELEFONO = 'Ingresá un teléfono válido (solo números)';

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_TELEFONO = /^\+?\d{8,15}$/;

/** Datos que acepta `POST /api/reservas` y que valida el formulario de reserva. */
export const reservaInputSchema = z.object({
  canchaId: z
    .string({ error: () => ({ message: MENSAJE_CANCHA }) })
    .trim()
    .min(1, MENSAJE_CANCHA),
  fecha: z
    .string({ error: () => ({ message: MENSAJE_FECHA_INVALIDA }) })
    .trim()
    .superRefine((fecha, contexto) => {
      // Un solo mensaje por campo: si el formato ya falló, no seguimos revisando.
      if (!RE_FECHA.test(fecha) || !esFechaReal(fecha)) {
        contexto.addIssue({ code: 'custom', message: MENSAJE_FECHA_INVALIDA });
        return;
      }
      if (fecha < fechaDeHoy()) {
        contexto.addIssue({ code: 'custom', message: MENSAJE_FECHA_PASADA });
      }
    }),
  horaInicio: z
    .string({ error: () => ({ message: MENSAJE_HORARIO }) })
    .trim()
    .refine((hora) => HORARIOS.includes(hora), MENSAJE_HORARIO),
  nombreCliente: z
    .string({ error: () => ({ message: MENSAJE_NOMBRE }) })
    .trim()
    .min(2, MENSAJE_NOMBRE)
    .max(60, MENSAJE_NOMBRE),
  telefono: z
    .string({ error: () => ({ message: MENSAJE_TELEFONO }) })
    .trim()
    .regex(RE_TELEFONO, MENSAJE_TELEFONO),
});

export type ReservaInput = z.infer<typeof reservaInputSchema>;

/** Datos que acepta `PATCH /api/reservas/:id` (al menos un campo). */
export const reservaPatchSchema = z
  .object({
    estado: z.enum(ESTADOS_RESERVA, { error: () => ({ message: 'Estado no válido' }) }).optional(),
    estadoSena: z
      .enum(ESTADOS_SENA, { error: () => ({ message: 'Estado de seña no válido' }) })
      .optional(),
  })
  .refine((datos) => datos.estado !== undefined || datos.estadoSena !== undefined, {
    message: 'Ingresá al menos un campo para actualizar',
  });

export type ReservaPatch = z.infer<typeof reservaPatchSchema>;
