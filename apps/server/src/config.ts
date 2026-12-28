/**
 * Lectura de las variables de entorno documentadas en `.env.example`.
 * Si un valor no es válido, se usa el valor por defecto en lugar de fallar.
 */

import { fileURLToPath } from 'node:url';

import { config as cargarArchivoEnv } from 'dotenv';

/** Carga el archivo `.env` de la raíz del proyecto, si existe. */
export function cargarVariablesDeEntorno(): void {
  cargarArchivoEnv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
}

/** Puerto del servidor (`PORT`). */
export function leerPuerto(): number {
  const valor = Number(process.env.PORT ?? 3001);
  return Number.isInteger(valor) && valor > 0 ? valor : 3001;
}

/** Retraso artificial de las respuestas en milisegundos (`LATENCIA_MS`). */
export function leerLatenciaMs(): number {
  const valor = Number.parseInt(process.env.LATENCIA_MS ?? '0', 10);
  return Number.isNaN(valor) || valor < 0 ? 0 : valor;
}

/** Si es `true`, `PATCH /api/reservas/:id` responde 500 (`SIMULAR_FALLO`). */
export function leerSimularFallo(): boolean {
  return process.env.SIMULAR_FALLO === 'true';
}

/**
 * Clave del LLM opcional del asistente (`LLM_API_KEY`).
 * Sin esta variable se usa `InterpreteReglas` (sin API externa).
 */
export function leerLlmApiKey(): string | undefined {
  const valor = process.env.LLM_API_KEY?.trim();
  return valor ? valor : undefined;
}

/**
 * URL de conexión a PostgreSQL (`DATABASE_URL`).
 * Si está vacía o no está definida, devuelve `undefined` y la aplicación
 * usa el repositorio en memoria.
 */
export function leerDatabaseUrl(): string | undefined {
  const valor = process.env.DATABASE_URL?.trim();
  return valor ? valor : undefined;
}
