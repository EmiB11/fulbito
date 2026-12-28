import { defineConfig } from '@playwright/test';

/**
 * Configuración de Playwright (punto 8 del núcleo).
 *
 * `npm run e2e` levanta servidor y cliente automáticamente con `webServer`
 * (o reutiliza los que ya estén corriendo) y corre las pruebas de punta a
 * punta. `npm run capturas` usa el mismo levantamiento para generar las
 * fotos del MANUAL.md en `docs/capturas/`.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // El estado vive en memoria compartida: los tests corren en serie.
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    { name: 'e2e', testIgnore: /capturas\.spec\.ts/ },
    { name: 'capturas', testMatch: /capturas\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'npm run dev -w @fulbito/server',
      url: 'http://localhost:3001/api/canchas',
      cwd: '..',
      reuseExistingServer: true,
      timeout: 60_000,
      // Los e2e corren siempre con el repositorio en memoria (datos
      // frescos y deterministas en cada corrida), aunque exista un .env
      // con DATABASE_URL: dotenv no pisa variables ya definidas.
      env: { ...process.env, DATABASE_URL: '' },
    },
    {
      command: 'npm run dev -w @fulbito/client',
      url: 'http://localhost:5173',
      cwd: '..',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
