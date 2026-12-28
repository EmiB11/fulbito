import { z } from 'zod';

import { HORARIOS, TIPOS_CANCHA } from '../constantes';
import { esFechaReal, fechaDeHoy } from '../fechas';
import type { Reserva } from '../tipos';

// Mismos textos que el esquema de reserva: cuando el asistente pide un dato,
// la frase es idéntica a la del formulario y a la del servidor.
const MENSAJE_SESION = 'Ingresá un identificador de sesión válido';
const MENSAJE_MENSAJE = 'Escribí un mensaje (entre 1 y 500 caracteres)';
const MENSAJE_FECHA_INVALIDA = 'Ingresá una fecha válida';
const MENSAJE_FECHA_PASADA = 'La fecha no puede ser pasada';
const MENSAJE_HORARIO = 'Elegí un horario entre 16:00 y 23:00';
const MENSAJE_CANCHA = 'Elegí una cancha (fútbol 5 o fútbol 7)';
const MENSAJE_NOMBRE = 'El nombre debe tener entre 2 y 60 caracteres';
const MENSAJE_TELEFONO = 'Ingresá un teléfono válido (solo números)';

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_TELEFONO = /^\+?\d{8,15}$/;
const RE_SESION = /^[A-Za-z0-9-]{8,64}$/;

/** Datos que acepta `POST /api/asistente/mensaje`. */
export const asistenteMensajeSchema = z.object({
  sesionId: z
    .string({ error: () => ({ message: MENSAJE_SESION }) })
    .trim()
    .regex(RE_SESION, MENSAJE_SESION),
  mensaje: z
    .string({ error: () => ({ message: MENSAJE_MENSAJE }) })
    .trim()
    .min(1, MENSAJE_MENSAJE)
    .max(500, MENSAJE_MENSAJE),
});

export type AsistenteMensaje = z.infer<typeof asistenteMensajeSchema>;

/**
 * Lo que el `Interprete` extrae del texto libre ("¿hay cancha mañana a las
 * 21?"). Todos los campos son opcionales: un mensaje puede traer solo parte
 * del pedido.
 *
 * Esta lectura **se valida con este esquema — el mismo que usa el cliente —
 * antes de tocar el servicio**: la IA solo propone datos estructurados, nunca
 * decide disponibilidad ni reglas de negocio.
 */
export const interpretacionSchema = z.object({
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
    })
    .optional(),
  horaInicio: z
    .string({ error: () => ({ message: MENSAJE_HORARIO }) })
    .trim()
    .refine((hora) => HORARIOS.includes(hora), MENSAJE_HORARIO)
    .optional(),
  tipoCancha: z.enum(TIPOS_CANCHA, { error: () => ({ message: MENSAJE_CANCHA }) }).optional(),
  /** Confirmación explícita del usuario ("sí", "confirmar"). */
  confirmar: z.boolean().optional(),
  nombreCliente: z
    .string({ error: () => ({ message: MENSAJE_NOMBRE }) })
    .trim()
    .min(2, MENSAJE_NOMBRE)
    .max(60, MENSAJE_NOMBRE)
    .optional(),
  telefono: z
    .string({ error: () => ({ message: MENSAJE_TELEFONO }) })
    .trim()
    .regex(RE_TELEFONO, MENSAJE_TELEFONO)
    .optional(),
});

export type Interpretacion = z.infer<typeof interpretacionSchema>;

/** Respuesta de `POST /api/asistente/mensaje`. */
export type AsistenteRespuesta = {
  sesionId: string;
  /** Texto del asistente para el próximo bubble del chat. */
  respuesta: string;
  /** Se completa solo cuando el chat creó la reserva. */
  reserva?: Reserva;
};
