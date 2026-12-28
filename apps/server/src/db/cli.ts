/**
 * Script `npm run db:setup`: crea la base de datos si no existe, crea las
 * tablas del esquema y carga los datos semilla solo si la base está vacía.
 *
 * Lee `DATABASE_URL` desde `.env` (ver `.env.example`).
 */
import { cargarVariablesDeEntorno, leerDatabaseUrl } from '../config';
import { prepararBaseDeDatos } from './prepararBaseDatos';

cargarVariablesDeEntorno();

const databaseUrl = leerDatabaseUrl();
if (!databaseUrl) {
  console.error('Falta DATABASE_URL.');
  console.error('Copiá .env.example a .env y completá la contraseña de PostgreSQL.');
  process.exit(1);
}

const repositorio = await prepararBaseDeDatos(databaseUrl);
await repositorio.cerrar();

console.log('Base de datos lista: tablas creadas y datos semilla cargados si estaba vacía.');
