import type { Reserva } from '@fulbito/shared';

import type { ReservaRepository } from './ReservaRepository';

/**
 * Repositorio en memoria con copias defensivas: quien consulta o guarda
 * recibe siempre una copia, no la referencia interna.
 */
export class ReservaRepositoryEnMemoria implements ReservaRepository {
  private readonly reservas = new Map<string, Reserva>();

  constructor(semilla: readonly Reserva[] = []) {
    for (const reserva of semilla) {
      this.reservas.set(reserva.id, { ...reserva });
    }
  }

  todas(): Reserva[] {
    return [...this.reservas.values()].map((reserva) => ({ ...reserva }));
  }

  porId(id: string): Reserva | undefined {
    const reserva = this.reservas.get(id);
    return reserva ? { ...reserva } : undefined;
  }

  agregar(reserva: Reserva): void {
    this.reservas.set(reserva.id, { ...reserva });
  }

  reemplazar(reserva: Reserva): void {
    this.reservas.set(reserva.id, { ...reserva });
  }

  hayConfirmada(canchaId: string, fecha: string, horaInicio: string): boolean {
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
