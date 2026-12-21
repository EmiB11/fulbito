/**
 * Lectura de las variables de entorno documentadas en `.env.example`.
 * Si un valor no es válido, se usa el valor por defecto en lugar de fallar.
 */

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
