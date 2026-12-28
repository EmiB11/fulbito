import type { Interpretacion } from '@fulbito/shared';

/**
 * Lo que el intérprete descubre en el mensaje del usuario, antes de
 * validarlo con el esquema compartido (`interpretacionSchema`).
 */
export type Lectura = Partial<Interpretacion>;

/** Contexto que el servicio conoce y el intérprete necesita para leer el texto. */
export type ContextoInterpretacion = {
  /** Fecha de hoy en YYYY-MM-DD, para resolver "mañana" sin depender del reloj. */
  hoy: string;
  /** `true` cuando el asistente está esperando nombre y teléfono. */
  esperandoDatos: boolean;
};

/**
 * Interprete detrás de una interfaz (spec 13): convierte texto libre en
 * datos estructurados. **No decide nada**: la disponibilidad y las reglas
 * de negocio las resuelve `ReservaService`, igual que el formulario.
 *
 * Hay dos implementaciones: `InterpreteReglas` (por defecto, sin API
 * externa) y `InterpreteLlm` (opcional, con `LLM_API_KEY`).
 */
export interface Interprete {
  interpretar(mensaje: string, contexto: ContextoInterpretacion): Promise<Lectura>;
}
