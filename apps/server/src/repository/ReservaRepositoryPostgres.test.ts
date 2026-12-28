import type { Reserva } from '@fulbito/shared';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { cargarVariablesDeEntorno } from '../config';
import { crearBaseDeDatosSiNoExiste } from '../db/prepararBaseDatos';
import { ReservaRepositoryPostgres } from './ReservaRepositoryPostgres';

// Permite que `DATABASE_URL` (y `DATABASE_URL_TEST`) vengan del `.env`
// del repositorio, igual que en el servidor.
cargarVariablesDeEntorno();

/**
 * Tests de integración con PostgreSQL real.
 *
 * Se ejecutan solo cuando hay una base de prueba disponible: se usa
 * `DATABASE_URL_TEST` si está definida, o si no la base `fulbito_test`
 * derivada de `DATABASE_URL`. Sin ninguna de las dos, el archivo se
 * salta (el resto del suite no depende de una base de datos).
 */
function urlDePrueba(): string | undefined {
  const explicita = process.env.DATABASE_URL_TEST;
  if (explicita !== undefined && explicita !== '') return explicita;

  const principal = process.env.DATABASE_URL;
  if (principal === undefined || principal === '') return undefined;

  const url = new URL(principal);
  url.pathname = '/fulbito_test';
  return url.toString();
}

describe.runIf(urlDePrueba() !== undefined)('ReservaRepositoryPostgres', () => {
  let repositorio: ReservaRepositoryPostgres;

  beforeAll(async () => {
    const url = urlDePrueba();
    if (!url) throw new Error('Falta la URL de la base de prueba');

    // Base limpia en cada corrida: se crea si no existe y se vacían las
    // tablas para que las semillas arranquen de cero.
    await crearBaseDeDatosSiNoExiste(url);
    const cliente = new Client({ connectionString: url });
    await cliente.connect();
    await cliente.query('DROP TABLE IF EXISTS reservas, canchas CASCADE');
    await cliente.end();

    repositorio = await ReservaRepositoryPostgres.conectar(url);
    await repositorio.inicializar();
  });

  afterAll(async () => {
    await repositorio.cerrar();
  });

  it('carga las tres canchas del catálogo', async () => {
    const canchas = await repositorio.canchas();
    expect(canchas).toHaveLength(3);
    expect(canchas[0]).toEqual({
      id: 'cancha-1',
      nombre: 'Cancha 1',
      tipo: 'futbol5',
      precioPorHora: 15000,
      activa: true,
    });
  });

  it('carga las 40 reservas semilla', async () => {
    const todas = await repositorio.todas();
    expect(todas).toHaveLength(40);
  });

  it('guarda una reserva nueva y la devuelve tal cual', async () => {
    const reserva: Reserva = {
      id: 'test-agregar',
      canchaId: 'cancha-2',
      fecha: '2030-06-10',
      horaInicio: '21:00',
      nombreCliente: 'Ana Torres',
      telefono: '1122334455',
      estado: 'confirmada',
      estadoSena: 'pendiente',
      creadaEn: '2030-06-01T10:00:00.000Z',
    };

    await repositorio.agregar(reserva);
    expect(await repositorio.porId('test-agregar')).toEqual(reserva);
    expect(await repositorio.porId('id-que-no-existe')).toBeUndefined();
  });

  it('reemplaza una reserva existente (cancelar o marcar seña)', async () => {
    const original = await repositorio.porId('test-agregar');
    expect(original).toBeDefined();
    if (!original) return;

    const cancelada: Reserva = { ...original, estado: 'cancelada' };
    await repositorio.reemplazar(cancelada);
    expect(await repositorio.porId('test-agregar')).toEqual(cancelada);
  });

  it('detecta turnos confirmados y los libera al cancelar', async () => {
    // Turno ocupado por una semilla confirmada.
    const ocupadas = (await repositorio.todas()).filter(
      (reserva) => reserva.estado === 'confirmada',
    );
    const ocupada = ocupadas[0];
    expect(ocupada).toBeDefined();
    if (!ocupada) return;
    expect(
      await repositorio.hayConfirmada(ocupada.canchaId, ocupada.fecha, ocupada.horaInicio),
    ).toBe(true);

    // Una reserva cancelada no ocupa el turno.
    const liberada: Reserva = { ...ocupada, estado: 'cancelada' };
    await repositorio.reemplazar(liberada);
    expect(
      await repositorio.hayConfirmada(ocupada.canchaId, ocupada.fecha, ocupada.horaInicio),
    ).toBe(false);
  });

  it('conserva los datos al reconectar: no viven en la memoria del proceso', async () => {
    // La reserva `test-agregar` se guardó en la corrida anterior de este
    // archivo: si estuviera solo en memoria, una conexión nueva no la vería.
    await repositorio.cerrar();
    repositorio = await ReservaRepositoryPostgres.conectar(urlDePrueba()!);
    expect(await repositorio.porId('test-agregar')).toBeDefined();
  });
});
