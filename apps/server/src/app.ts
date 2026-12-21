import express from 'express';

import { leerLatenciaMs, leerSimularFallo } from './config';
import { manejarErrores } from './middlewares/errores';
import { latencia } from './middlewares/latencia';
import { ReservaRepositoryEnMemoria } from './repository/ReservaRepositoryEnMemoria';
import { CANCHAS, generarReservasSemilla } from './repository/semillas';
import { crearRutas } from './routes';
import { ReservaService } from './services/ReservaService';

export type ConfiguracionApp = {
  /** Retraso artificial de las respuestas en ms. Por defecto, `LATENCIA_MS`. */
  latenciaMs?: number;
  /** Si es `true`, `PATCH /api/reservas/:id` responde 500. Por defecto, `SIMULAR_FALLO`. */
  simularFallo?: boolean;
};

/**
 * Crea la aplicación Express completa, con un repositorio en memoria nuevo
 * cargado con los datos semilla.
 *
 * Se separa del arranque (`index.ts`) para que los tests de Supertest
 * puedan crear una instancia aislada, con sus propios datos.
 */
export function crearApp(configuracion: ConfiguracionApp = {}): express.Express {
  const latenciaMs = configuracion.latenciaMs ?? leerLatenciaMs();
  const simularFallo = configuracion.simularFallo ?? leerSimularFallo();

  const repositorio = new ReservaRepositoryEnMemoria(generarReservasSemilla());
  const servicio = new ReservaService(repositorio, CANCHAS);

  const app = express();
  app.use(express.json());
  app.use(latencia(latenciaMs));

  app.use('/api', crearRutas(servicio, { simularFallo }));

  // Ruta desconocida dentro de /api.
  app.use('/api', (_req, res) => {
    res.status(404).json({ codigo: 'RUTA_NO_ENCONTRADA', mensaje: 'Esa ruta no existe' });
  });

  // Manejador de errores central: siempre al final.
  app.use(manejarErrores);

  return app;
}
