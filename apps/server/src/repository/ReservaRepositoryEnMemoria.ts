import type { Cancha, Reserva } from '@fulbito/shared';

import type { ReservaRepository } from './ReservaRepository';
import { CANCHAS } from './semillas';

/**
 * Repositorio en memoria con copias defensivas: quien consulta o guarda
 * recibe siempre una copia, no la referencia interna.
 *
 * Se usa como respaldo cuando no hay `DATABASE_URL` (y en los tests
 * unitarios, que no necesitan una base de datos real).
 */
export class ReservaRepositoryEnMemoria implements ReservaRepository {
  private readonly reservas = new Map<string, Reserva>();
  private readonly catalogo: Cancha[];

  constructor(semilla: readonly Reserva[] = [], canchas: readonly Cancha[] = CANCHAS) {
    for (const reserva of semilla) {
      this.reservas.set(reserva.id, { ...reserva });
    }
    this.catalogo = canchas.map((cancha) => ({ ...cancha }));
  }

  async canchas(): Promise<Cancha[]> {
    return this.catalogo.map((cancha) => ({ ...cancha }));
  }

  async todas(): Promise<Reserva[]> {
    return [...this.reservas.values()].map((reserva) => ({ ...reserva }));
  }

  async porId(id: string): Promise<Reserva | undefined> {
    const reserva = this.reservas.get(id);
    return reserva ? { ...reserva } : undefined;
  }

  async agregar(reserva: Reserva): Promise<void> {
    this.reservas.set(reserva.id, { ...reserva });
  }

  async reemplazar(reserva: Reserva): Promise<void> {
    this.reservas.set(reserva.id, { ...reserva });
  }

  async hayConfirmada(canchaId: string, fecha: string, horaInicio: string): Promise<boolean> {
    for (const reserva of this.reservas.values()) {
      if (
        reserva.estado === 'confirmada' &&
        reserva.canchaId === canchaId &&
        reserva.fecha === fecha &&
        reserva.horaInicio === horaInicio
      ) {
        return true;
      }
    }
    return false;
  }
}
