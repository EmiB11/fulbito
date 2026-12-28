import { crearApp } from './app';
import { cargarVariablesDeEntorno, leerDatabaseUrl, leerPuerto } from './config';

cargarVariablesDeEntorno();

const databaseUrl = leerDatabaseUrl();

try {
  const app = await crearApp({ databaseUrl });
  const puerto = leerPuerto();

  app.listen(puerto, () => {
    const origen = databaseUrl ? 'PostgreSQL' : 'memoria (sin DATABASE_URL)';
    console.log(`Fulbito API escuchando en http://localhost:${puerto}/api (datos en ${origen})`);
  });
} catch (error) {
  console.error('No se pudo abrir la base de datos de PostgreSQL.');
  console.error('Revisá DATABASE_URL en .env, que el servidor esté corriendo y que exista la base');
  console.error('(la crea y siembra `npm run db:setup`).');
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
