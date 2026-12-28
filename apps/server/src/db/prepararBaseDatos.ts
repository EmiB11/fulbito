import { Client } from 'pg';

import { ReservaRepositoryPostgres } from '../repository/ReservaRepositoryPostgres';

/** Devuelve el nombre de base de una URL, validando que sea un identificador seguro. */
function nombreDeBase(databaseUrl: string): string {
  const nombre = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));
  if (!/^[a-zA-Z0-9_]+$/.test(nombre)) {
    throw new Error(`La URL de la base debe terminar en un nombre simple: "${nombre}"`);
  }
  return nombre;
}

/**
 * Crea la base de datos si todavía no existe.
 *
 * Se conecta primero a la base `postgres` (siempre presente en una
 * instalación de PostgreSQL) porque `CREATE DATABASE` no se puede ejecutar
 * dentro de otra conexión a la base destino.
 */
export async function crearBaseDeDatosSiNoExiste(databaseUrl: string): Promise<void> {
  const nombre = nombreDeBase(databaseUrl);
  const urlAdmin = new URL(databaseUrl);
  urlAdmin.pathname = '/postgres';

  const cliente = new Client({ connectionString: urlAdmin.toString() });
  await cliente.connect();
  try {
    const existente = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [nombre]);
    if ((existente.rowCount ?? 0) === 0) {
      await cliente.query(`CREATE DATABASE "${nombre}"`);
    }
  } finally {
    await cliente.end();
  }
}

/**
 * Prepara una base para usarla con la aplicación: la crea si no existe,
 * crea las tablas y carga los datos semilla si está vacía.
 *
 * La usan el script `npm run db:setup` y los tests del repositorio.
 */
export async function prepararBaseDeDatos(databaseUrl: string): Promise<ReservaRepositoryPostgres> {
  await crearBaseDeDatosSiNoExiste(databaseUrl);
  const repositorio = await ReservaRepositoryPostgres.conectar(databaseUrl);
  try {
    await repositorio.inicializar();
  } catch (error) {
    await repositorio.cerrar();
    throw error;
  }
  return repositorio;
}
