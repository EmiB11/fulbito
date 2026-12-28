import { readFileSync } from 'node:fs';

import type { Cancha, Reserva } from '@fulbito/shared';
import { Pool } from 'pg';

import type { ReservaRepository } from './ReservaRepository';
import { CANCHAS, generarReservasSemilla } from './semillas';

/** Forma cruda de una fila de la tabla `canchas`. */
type FilaCancha = {
  id: string;
  nombre: string;
  tipo: Cancha['tipo'];
  precio_por_hora: number;
  activa: boolean;
};

/** Forma cruda de una fila de la tabla `reservas`. */
type FilaReserva = {
  id: string;
  cancha_id: string;
  fecha: string;
  hora_inicio: string;
  nombre_cliente: string;
  telefono: string;
  estado: Reserva['estado'];
  estado_sena: Reserva['estadoSena'];
  creada_en: Date;
};

/** Convierte una fila de la base en el tipo de dominio `Reserva`. */
function aReserva(fila: FilaReserva): Reserva {
  return {
    id: fila.id,
    canchaId: fila.cancha_id,
    fecha: fila.fecha,
    horaInicio: fila.hora_inicio,
    nombreCliente: fila.nombre_cliente,
    telefono: fila.telefono,
    estado: fila.estado,
    estadoSena: fila.estado_sena,
    creadaEn: fila.creada_en.toISOString(),
  };
}

const CARGA_RESERVA = `INSERT INTO reservas (
  id, cancha_id, fecha, hora_inicio, nombre_cliente, telefono, estado, estado_sena, creada_en
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`;

/**
 * Repositorio de canchas y reservas en PostgreSQL.
 *
 * Se conecta con `DATABASE_URL` y cumple la misma interfaz que el
 * repositorio en memoria, así que el servicio no sabe (ni necesita saber)
 * dónde están los datos. `inicializar()` crea las tablas si no existen y
 * carga los datos semilla solo si la base está vacía: al reiniciar el
 * servidor, lo que se guardó se conserva.
 */
export class ReservaRepositoryPostgres implements ReservaRepository {
  private constructor(private readonly pool: Pool) {}

  /** Conecta con la base indicada y valida que la conexión funcione. */
  static async conectar(databaseUrl: string): Promise<ReservaRepositoryPostgres> {
    const pool = new Pool({ connectionString: databaseUrl });
    try {
      await pool.query('SELECT 1');
    } catch (error) {
      await pool.end();
      throw error;
    }
    return new ReservaRepositoryPostgres(pool);
  }

  /** Crea las tablas (si no existen) y siembra los datos de ejemplo si la base está vacía. */
  async inicializar(): Promise<void> {
    const esquema = readFileSync(new URL('../db/esquema.sql', import.meta.url), 'utf8');
    await this.pool.query(esquema);
    await this.sembrarSiVacia();
  }

  /** Cierra las conexiones del pool. */
  async cerrar(): Promise<void> {
    await this.pool.end();
  }

  async canchas(): Promise<Cancha[]> {
    const { rows } = await this.pool.query<FilaCancha>(
      'SELECT id, nombre, tipo, precio_por_hora, activa FROM canchas ORDER BY id',
    );
    return rows.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      tipo: fila.tipo,
      precioPorHora: fila.precio_por_hora,
      activa: fila.activa,
    }));
  }

  async todas(): Promise<Reserva[]> {
    const { rows } = await this.pool.query<FilaReserva>(
      'SELECT id, cancha_id, fecha, hora_inicio, nombre_cliente, telefono, estado, estado_sena, creada_en FROM reservas',
    );
    return rows.map(aReserva);
  }

  async porId(id: string): Promise<Reserva | undefined> {
    const { rows } = await this.pool.query<FilaReserva>(
      'SELECT id, cancha_id, fecha, hora_inicio, nombre_cliente, telefono, estado, estado_sena, creada_en FROM reservas WHERE id = $1',
      [id],
    );
    const fila = rows[0];
    return fila ? aReserva(fila) : undefined;
  }

  async agregar(reserva: Reserva): Promise<void> {
    await this.pool.query(CARGA_RESERVA, [
      reserva.id,
      reserva.canchaId,
      reserva.fecha,
      reserva.horaInicio,
      reserva.nombreCliente,
      reserva.telefono,
      reserva.estado,
      reserva.estadoSena,
      reserva.creadaEn,
    ]);
  }

  async reemplazar(reserva: Reserva): Promise<void> {
    await this.pool.query(
      `UPDATE reservas SET
        cancha_id = $2,
        fecha = $3,
        hora_inicio = $4,
        nombre_cliente = $5,
        telefono = $6,
        estado = $7,
        estado_sena = $8,
        creada_en = $9
      WHERE id = $1`,
      [
        reserva.id,
        reserva.canchaId,
        reserva.fecha,
        reserva.horaInicio,
        reserva.nombreCliente,
        reserva.telefono,
        reserva.estado,
        reserva.estadoSena,
        reserva.creadaEn,
      ],
    );
  }

  async hayConfirmada(canchaId: string, fecha: string, horaInicio: string): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      `SELECT 1 FROM reservas
       WHERE cancha_id = $1 AND fecha = $2 AND hora_inicio = $3 AND estado = 'confirmada'
       LIMIT 1`,
      [canchaId, fecha, horaInicio],
    );
    return (rowCount ?? 0) > 0;
  }

  /** Carga canchas y reservas de ejemplo solo si la tabla de canchas está vacía. */
  private async sembrarSiVacia(): Promise<void> {
    const { rows } = await this.pool.query<{ total: number }>(
      'SELECT COUNT(*)::int AS total FROM canchas',
    );
    if ((rows[0]?.total ?? 0) > 0) return;

    const cliente = await this.pool.connect();
    try {
      await cliente.query('BEGIN');
      for (const cancha of CANCHAS) {
        await cliente.query(
          'INSERT INTO canchas (id, nombre, tipo, precio_por_hora, activa) VALUES ($1, $2, $3, $4, $5)',
          [cancha.id, cancha.nombre, cancha.tipo, cancha.precioPorHora, cancha.activa],
        );
      }
      for (const reserva of generarReservasSemilla()) {
        await cliente.query(CARGA_RESERVA, [
          reserva.id,
          reserva.canchaId,
          reserva.fecha,
          reserva.horaInicio,
          reserva.nombreCliente,
          reserva.telefono,
          reserva.estado,
          reserva.estadoSena,
          reserva.creadaEn,
        ]);
      }
      await cliente.query('COMMIT');
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }
}
