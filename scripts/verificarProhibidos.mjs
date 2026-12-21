#!/usr/bin/env node
/**
 * Busca en el código fuente patrones que la especificación prohíbe (punto 1):
 *   - `any` usado como tipo
 *   - comentarios @ts-ignore, @ts-expect-error y @ts-nocheck
 *
 * Si encuentra alguno, termina con código de salida 1 para que `npm run check` falle.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const RAIZ = process.cwd();

const CARPETAS_IGNORADAS = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.git',
  'test-results',
  'playwright-report',
  'capturas',
]);

const EXTENSIONES_TS = new Set(['.ts', '.tsx']);

const PATRONES = [
  { descripcion: '`any` usado como tipo', expresion: /\bany\b/ },
  { descripcion: 'comentario `@ts-ignore`', expresion: /@ts-ignore\b/ },
  { descripcion: 'comentario `@ts-expect-error`', expresion: /@ts-expect-error\b/ },
  { descripcion: 'comentario `@ts-nocheck`', expresion: /@ts-nocheck\b/ },
];

/** Devuelve un iterador con todos los archivos .ts/.tsx del proyecto. */
function* archivosTypeScript(directorio) {
  for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
    if (entrada.isDirectory()) {
      if (CARPETAS_IGNORADAS.has(entrada.name)) continue;
      yield* archivosTypeScript(join(directorio, entrada.name));
    } else if (entrada.isFile() && EXTENSIONES_TS.has(extname(entrada.name))) {
      yield join(directorio, entrada.name);
    }
  }
}

const hallazgos = [];

for (const archivo of archivosTypeScript(RAIZ)) {
  const lineas = readFileSync(archivo, 'utf8').split(/\r?\n/);
  lineas.forEach((linea, indice) => {
    for (const { descripcion, expresion } of PATRONES) {
      const coincidencia = expresion.exec(linea);
      if (coincidencia) {
        hallazgos.push({
          archivo: relative(RAIZ, archivo).replaceAll('\\', '/'),
          linea: indice + 1,
          columna: coincidencia.index + 1,
          descripcion,
        });
      }
    }
  });
}

if (hallazgos.length > 0) {
  console.error('Se encontró código prohibido por la especificación:\n');
  for (const { archivo, linea, columna, descripcion } of hallazgos) {
    console.error(`  ${archivo}:${linea}:${columna}  ${descripcion}`);
  }
  console.error(
    '\nRevisá el archivo y usá un tipo en lugar de `any` (tampoco sirven los comentarios ts-*).',
  );
  process.exit(1);
}

console.log('Verificación de código prohibido: sin hallazgos.');
