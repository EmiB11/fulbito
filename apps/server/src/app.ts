import express from 'express';

import { AsistenteService } from './asistente/AsistenteService';
import type { Interprete } from './asistente/Interprete';
import { InterpreteLlm } from './asistente/InterpreteLlm';
import { InterpreteReglas } from './asistente/InterpreteReglas';
import { leerLatenciaMs, leerLlmApiKey, leerSimularFallo } from './config';
import { manejarErrores } from './middlewares/errores';
import { latencia } from './middlewares/latencia';
import type { ReservaRepository } from './repository/ReservaRepository';
import { ReservaRepositoryEnMemoria } from './repository/ReservaRepositoryEnMemoria';
import { ReservaRepositoryPostgres } from './repository/ReservaRepositoryPostgres';
import { generarReservasSemilla } from './repository/semillas';
import { crearRutas } from './routes';
import { ReservaService } from './services/ReservaService';

export type ConfiguracionApp = {
  /** Retraso artificial de las respuestas en ms. Por defecto, `LATENCIA_MS`. */
  latenciaMs?: number;
  /** Si es `true`, `PATCH /api/reservas/:id` responde 500. Por defecto, `SIMULAR_FALLO`. */
  simularFallo?: boolean;
  /** URL de PostgreSQL. Si se omite, se usa el repositorio en memoria. */
  databaseUrl?: string;
  /** Clave del LLM opcional del asistente. Si se omite, `LLM_API_KEY`. */
  llmApiKey?: string;
};

/**
 * Crea la aplicación Express completa.
 *
 * - Con `databaseUrl`: se conecta a PostgreSQL, crea las tablas si no
 *   existen y carga los datos semilla solo si la base está vacía.
 * - Sin `databaseUrl`: usa un repositorio en memoria nuevo con los datos
 *   semilla (respaldo y tests, que no necesitan una base de datos).
 *
 * Se separa del arranque (`index.ts`) para que los tests de Supertest
 * puedan crear una instancia aislada, con sus propios datos.
 */
export async function crearApp(configuracion: ConfiguracionApp = {}): Promise<express.Express> {
  const latenciaMs = configuracion.latenciaMs ?? leerLatenciaMs();
  const simularFallo = configuracion.simularFallo ?? leerSimularFallo();

  let repositorio: ReservaRepository;
  if (configuracion.databaseUrl !== undefined) {
    const postgres = await ReservaRepositoryPostgres.conectar(configuracion.databaseUrl);
    try {
      await postgres.inicializar();
    } catch (error) {
      await postgres.cerrar();
      throw error;
    }
    repositorio = postgres;
  } else {
    repositorio = new ReservaRepositoryEnMemoria(generarReservasSemilla());
  }

  const servicio = new ReservaService(repositorio);

  // Intérprete del chat: reglas (sin API externa) por defecto; con
  // LLM_API_KEY definida, la implementación opcional con LLM.
  const llmApiKey = configuracion.llmApiKey ?? leerLlmApiKey();
  const interprete: Interprete =
    llmApiKey === undefined ? new InterpreteReglas() : new InterpreteLlm(llmApiKey);
  const asistente = new AsistenteService(servicio, interprete);

  const app = express();
  app.use(express.json());
  app.use(latencia(latenciaMs));

  app.use('/api', crearRutas(servicio, asistente, { simularFallo }));

  // Ruta desconocida dentro de /api.
  app.use('/api', (_req, res) => {
    res.status(404).json({ codigo: 'RUTA_NO_ENCONTRADA', mensaje: 'Esa ruta no existe' });
  });

  // Manejador de errores central: siempre al final.
  app.use(manejarErrores);

  return app;
}
