import type { Reserva } from '@fulbito/shared';

/**
 * Interfaz del almacenamiento de reservas.
 *
 * La implementación en memoria permite levantar el proyecto sin base de datos.
 * Cambiarla por PostgreSQL más adelante no debería tocar al servicio ni a los
 * controladores: solo se reemplaza esta implementación por otra igual.
 */
export interface ReservaRepository {
  /** Devuelve todas las reservas. */
  todas(): Reserva[];

  /** Devuelve la reserva con ese id, o `undefined` si no existe. */
  porId(id: string): Reserva | undefined;

  /** Agrega una reserva nueva. */
  agregar(reserva: Reserva): void;

  /** Reemplaza la reserva existente con el mismo id. */
  reemplazar(reserva: Reserva): void;

  /** Indica si ya hay una reserva confirmada para ese cancha, fecha y hora. */
  hayConfirmada(canchaId: string, fecha: string, horaInicio: string): boolean;
}
