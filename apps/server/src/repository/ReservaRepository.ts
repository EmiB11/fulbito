import type { Cancha, Reserva } from '@fulbito/shared';

/**
 * Interfaz del almacenamiento de datos (catálogo de canchas y reservas).
 *
 * El contrato es asíncrono porque la implementación principal usa
 * PostgreSQL. La implementación en memoria permite levantar el proyecto y
 * correr los tests sin base de datos: ambas cumplen este mismo contrato,
 * así que cambiar de una a otra no toca al servicio ni a los controladores.
 */
export interface ReservaRepository {
  /** Devuelve el catálogo de canchas. */
  canchas(): Promise<Cancha[]>;

  /** Devuelve todas las reservas. */
  todas(): Promise<Reserva[]>;

  /** Devuelve la reserva con ese id, o `undefined` si no existe. */
  porId(id: string): Promise<Reserva | undefined>;

  /** Agrega una reserva nueva. */
  agregar(reserva: Reserva): Promise<void>;

  /** Reemplaza la reserva existente con el mismo id. */
  reemplazar(reserva: Reserva): Promise<void>;

  /** Indica si ya hay una reserva confirmada para esa cancha, fecha y hora. */
  hayConfirmada(canchaId: string, fecha: string, horaInicio: string): Promise<boolean>;
}
