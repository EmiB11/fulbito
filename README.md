# Fulbito

Sistema de turnos para canchas de fútbol 5 y 7: reservar un turno en segundos
y gestionarlo desde un panel de reservas. **Fulbito** es el nombre elegido para
este MVP (la especificación lo plantea como _Canchya/CanchaYa_).

---

## 1. Cómo levantarlo

Requisitos: [Node.js](https://nodejs.org) 20 o superior y npm (y
[PostgreSQL](https://www.postgresql.org) 14 o superior si querés que los datos
se guarden de verdad).

```bash
npm install        # instala dependencias de todos los paquetes
npm run dev        # levanta cliente y servidor juntos con datos de ejemplo
```

Abrí **http://localhost:5173** en el navegador. Con eso ya está todo
funcionando, sin variables de entorno: si no hay base de datos configurada,
la app guarda los datos **en memoria** (se pierden al reiniciar, ideal para
mirarla rápido).

### Usar PostgreSQL (recomendado para que los datos persistan)

```bash
copy .env.example .env      # en Mac/Linux: cp .env.example .env
#   → completá la contraseña de PostgreSQL en DATABASE_URL
npm run db:setup            # crea la base, el esquema y los datos de ejemplo
npm run dev
```

Con `DATABASE_URL` definida, el servidor guarda **canchas y reservas en
PostgreSQL**: al reiniciar, lo que se guardó sigue ahí (la primera vez que
una base está vacía se siembran las 3 canchas y 40 reservas de ejemplo).

> **Importante:** las variables se leen **solo al arrancar** el servidor. Si
> ya tenías `npm run dev` corriendo cuando creaste el `.env`, reiniciá el
> servidor (Ctrl+C y otra vez `npm run dev`) para que lo use.

### Scripts

| Comando            | Qué hace                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `npm run dev`      | Levanta cliente (5173) y servidor (3001) en paralelo con datos semilla                                 |
| `npm run db:setup` | Crea la base de PostgreSQL (si no existe), el esquema y los datos de ejemplo                           |
| `npm run check`    | TypeScript estricto en todos los paquetes + ESLint + busca `any`/`@ts-ignore` (falla si aparece)       |
| `npm test`         | Tests unitarios y de integración (Vitest: shared, servidor con Supertest, cliente con Testing Library) |
| `npm run e2e`      | Prueba de punta a punta con Playwright; levanta todo automáticamente                                   |
| `npm run capturas` | Genera las capturas del MANUAL.md con Playwright desde la app real                                     |
| `npm run format`   | Formatea el código con Prettier                                                                        |

### Variables de entorno

Se definen en un archivo `.env` (hay un `.env.example` de referencia):

| Variable        | Efecto                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `PORT`          | Puerto del servidor (por defecto 3001)                                                                                     |
| `LATENCIA_MS`   | Retraso artificial en las respuestas, para ver los estados de carga                                                        |
| `SIMULAR_FALLO` | Si es `true`, cualquier `PATCH` responde 500. **Es la forma documentada de provocar el fallo del punto 3** (ver sección 5) |
| `DATABASE_URL`  | URL de PostgreSQL. **Sin esta variable la app guarda los datos en memoria** (se pierden al reiniciar)                      |
| `LLM_API_KEY`   | Clave opcional del LLM del asistente. **Sin ella se usan reglas locales**, sin API externa                                 |

---

## 2. Qué problema resuelve

Hoy, los complejos chicos de canchas de fútbol gestionan sus turnos con un
cuaderno y mensajes de WhatsApp: anotan a mano, olvidan reservas, se pisan dos
turnos y no tienen una vista clara de la semana.

Fulbito resuelve eso para la función principal del negocio: **reservar un turno
y gestionarlo**. El cliente reserva en segundos desde cualquier navegador (sin
instalar nada ni registrarse), y el encargado ve todas las reservas en un panel
con filtros, búsqueda, paginación y acciones rápidas (cancelar, marcar la seña
como pagada). La validación vive en un único lugar, así que el formulario y el
servidor rechazan exactamente los mismos datos con los mismos mensajes.

---

## 3. Qué construí en este MVP y qué dejé para después

### Construido y funcionando

- Catálogo de canchas con datos de ejemplo (3 canchas).
- Formulario de nueva reserva con **horarios reales** según la disponibilidad
  que consulta al servidor.
- Panel de reservas: listado con **filtros y página en la URL** (enlaces
  compartibles), **búsqueda con debounce** que descarta respuestas viejas,
  estados de carga/error/vacío y paginación accesible.
- **Cancelar una reserva** y **marcar la seña como pagada** con actualización
  optimista (la fila cambia al instante; si el servidor falla se revierte y
  avisa).
- Validación compartida cliente/servidor con el mismo esquema Zod y los mismos
  mensajes.
- **Persistencia en PostgreSQL** (canchas y reservas) detrás de una interfaz,
  con respaldo en memoria si no hay base configurada.
- **Asistente por chat** (fase 8): pantalla `/asistente` estilo WhatsApp con
  `POST /api/asistente/mensaje` (`{ sesionId, mensaje }`), un `Interprete`
  detrás de una interfaz (reglas por defecto, sin API externa; LLM opcional
  con `LLM_API_KEY`) que extrae `{ fecha, horaInicio, tipoCancha }` del texto
  libre, estados de carga/error/vacío también en el chat y reserva creada por
  el mismo servicio que el formulario.
- Prueba de punta a punta con Playwright, incluida una reserva hecha **solo con
  el teclado** y otra **conversando con el asistente**.
- README (este archivo) y MANUAL.md con capturas reales generadas por script.

### Queda para después

- Conexión real con WhatsApp Business API.
- Cobro de seña con link de pago.
- Recordatorios automáticos y lista de espera.
- Varios complejos, usuarios y roles, login.
- Estadísticas de ocupación e ingresos.
- Torneos y otros deportes.

---

## 4. Decisiones importantes

- **Monorepo con npm workspaces:** `packages/shared`, `apps/server`,
  `apps/client` y `e2e`. El paquete `shared` se importa directamente como
  código fuente, así que cliente y servidor consumen los mismos tipos y
  esquemas sin paso de compilación extra.
- **Almacenamiento detrás de una interfaz:** `ReservaRepository` es una
  interfaz con dos implementaciones: `ReservaRepositoryPostgres` (la
  principal, con `DATABASE_URL`) y `ReservaRepositoryEnMemoria` (respaldo y
  tests, sin base de datos). El servicio y los controladores no saben cuál
  está en uso: cambiar de una a otra no los toca. Los datos semilla (3
  canchas y 40 reservas) se cargan solo si la base está vacía, así que al
  reiniciar el servidor lo guardado se conserva.
- **Los tests corren en los dos mundos:** `npm test` usa el repositorio en
  memoria (rápido y aislado) y, además, ejecuta los tests de integración de
  PostgreSQL contra una base `fulbito_test` cuando hay `DATABASE_URL`
  configurada. Los e2e fuerzan el repositorio en memoria para que cada
  corrida sea determinista.
- **Un único esquema Zod en `shared`:** los mensajes de validación ("Ingresá un
  teléfono válido (solo números)", etc.) viven en un solo archivo y los usan el
  formulario (`zodResolver`) y el servidor; nunca se duplican.
- **TanStack Query** para el estado del servidor: caché por clave de consulta,
  `onMutate`/`onError` para las actualizaciones optimistas con reversión, y
  `AbortSignal` para cancelar peticiones viejas y descartar respuestas fuera de
  orden.
- **React Router 7 con `useSearchParams`:** los filtros del panel viven en la
  URL (se comparten, sobreviven a recargar y funcionan atrás/adelante). Se usó
  la versión 7 en lugar de la 6 por sus avisos de seguridad, manteniendo
  compatibilidad con React 18.
- **CSS Modules + `global.css`:** estilos por componente sin dependencias
  extra (se evaluó Tailwind y se descartó para no agregar tooling).
- **`concurrently` en `npm run dev`:** npm ejecuta los workspaces en serie y
  Vite bloquearía el proceso; con `concurrently` cliente y servidor corren
  juntos con un solo comando (punto 8).
- **Playwright con `webServer`:** `npm run e2e` levanta servidor y cliente
  solo, corre las pruebas y los apaga.
- **El asistente no decide nada:** el texto libre lo lee un `Interprete`
  detrás de una interfaz (`InterpreteReglas` con reglas y expresiones
  regulares por defecto; `InterpreteLlm` solo si hay `LLM_API_KEY`, con
  validación y respaldo automático a las reglas). Su lectura se valida con el
  esquema compartido `interpretacionSchema` y después la disponibilidad y la
  creación de la reserva pasan por `ReservaService`, igual que el formulario.
  Las sesiones del chat quedan en memoria (la conversación es volátil), pero
  las reservas que crea van al repositorio configurado (PostgreSQL o memoria).

---

## 5. Cómo provocar el fallo del punto 3

El punto 3 del núcleo exige una forma documentada de provocar un fallo del
servidor. En Fulbito es una variable de entorno:

```bash
SIMULAR_FALLO=true npm run dev
```

Con eso, cualquier `PATCH /api/reservas/:id` (cancelar o marcar la seña)
responde `500` con el mensaje _"No se pudo guardar el cambio. Probá de nuevo."_.
En el panel se ve el comportamiento completo: la fila cambia al instante
(actualización optimista), al fallar **vuelve al estado anterior** y aparece el
aviso `role="alert"` con el motivo. Levantando normalmente (`npm run dev`) el
mismo cambio se guarda sin problemas.

---

## 6. Los 8 puntos del núcleo → dónde se demuestra

| #   | Punto                                                                | Archivo de código                                                                                           | Test                                                                                                                                         | Comando                                       |
| --- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1   | TypeScript estricto, sin `any` ni `@ts-ignore`                       | `tsconfig.base.json`, `eslint.config.js`, `scripts/verificarProhibidos.mjs`                                 | El propio verificador falla si aparece alguno                                                                                                | `npm run check`                               |
| 2   | Mismo esquema de validación cliente/servidor con mensajes idénticos  | `packages/shared/src/esquemas/reserva.ts` (usado por `FormularioReserva.tsx` y por el servidor)             | `apps/server/src/apiReservas.test.ts` (dato inválido → mensaje exacto del esquema), `apps/client/src/componentes/FormularioReserva.test.tsx` | `npm test`                                    |
| 3   | Actualización optimista con reversión, aviso y fallo provocable      | `apps/client/src/paginas/PaginaPanel.tsx` (`useMutation` con `onMutate`/`onError`)                          | `apps/client/src/paginas/PaginaPanel.test.tsx` (optimista + reversión), `apps/server/src/apiReservas.test.ts` (`SIMULAR_FALLO` → 500)        | `npm test` y `SIMULAR_FALLO=true npm run dev` |
| 4   | Filtros y página del listado en la URL (compartible, atrás/adelante) | `apps/client/src/paginas/PaginaPanel.tsx` (`useSearchParams`)                                               | `PaginaPanel.test.tsx` (URL) + `e2e/tests/flujo.spec.ts` (aplicar filtro y recargar)                                                         | `npm test`, `npm run e2e`                     |
| 5   | Búsqueda que descarta respuestas viejas (desorden)                   | `PaginaPanel.tsx` (clave por parámetros) + `apps/client/src/api/cliente.ts` (`AbortSignal`)                 | `PaginaPanel.test.tsx` → "solo se muestra el resultado de la última búsqueda"                                                                | `npm test`                                    |
| 6   | Estados de carga, error y vacío                                      | `PaginaPanel.tsx`, `FormularioReserva.tsx`, `PaginaAsistente.tsx`                                           | `PaginaPanel.test.tsx`, `FormularioReserva.test.tsx` y `PaginaAsistente.test.tsx` (estados)                                                  | `npm test`; capturas en `MANUAL.md`           |
| 7   | Flujo usable solo con teclado, foco visible, etiquetas               | `FormularioReserva.tsx` (foco al primer inválido, `aria-describedby`), `componentes/Layout.tsx` (skip link) | `e2e/tests/flujo.spec.ts` → "crea una reserva usando solo el teclado"                                                                        | `npm run e2e`                                 |
| 8   | Prueba punta a punta con un solo comando                             | `e2e/playwright.config.ts` (`webServer` levanta todo)                                                       | `e2e/tests/flujo.spec.ts` y `e2e/tests/asistente.spec.ts` (4 pruebas)                                                                        | `npm run e2e`                                 |

---

## 7. Uso de IA

> **Sección a completar por la persona.** Este agente deja la plantilla y no
> inventa el contenido: hay que declarar herramientas usadas, para qué, y al
> menos un ejemplo real de algo que la IA propuso y la persona corrigió.

- **Herramientas usadas:** agente de IA (OpenCode) con acceso al repositorio, para leer código fuente y tests, escribir, editar y ejecutar comandos.
- **Para qué se usaron:** redactar README.md y MANUAL.md a partir del código real, reordenar y regenerar las capturas, y ejecutar la verificación completa.
- **Ejemplo real de algo que propuso la IA y yo corregí o descarté:**
  la IA propuso el borrador completo de ambos documentos con la tabla de los 8 puntos.
  yo elegí el nombre Fulbito para el producto (antes de este fase el proyecto no tenía nombre), elegí mantener la sección "Uso de IA" como plantilla vacía para completar a mano, y fijó el orden de los flujos del manual (cancelar antes de marcar la seña), lo que obligó a reordenar y regenerar las capturas. Sin esa corrección, el README habría nombrado al producto de otra forma y el manual habría documentado un orden distinto al del spec.

> Pista: cada fase del proyecto (0 a 7) terminó con una nota "Uso de IA" en el
> historial de la conversación, con lo que la IA propuso y lo que quedó a
> criterio de la persona. Copiá acá el ejemplo que hayas corregido vos.

---

## Estructura del proyecto

```
├── apps/
│   ├── client/          # React + Vite (puerto 5173)
│   └── server/          # Express + tsx (puerto 3001)
│       └── src/
│           ├── asistente/   # Interprete del chat: reglas y LLM opcional
│           └── db/          # esquema.sql de PostgreSQL, preparación y db:setup
├── packages/
│   └── shared/          # esquemas Zod, tipos y constantes (fuente única)
├── e2e/                 # Playwright: pruebas punta a punta y capturas
├── docs/capturas/       # capturas del MANUAL.md (generadas con npm run capturas)
├── scripts/             # verificación de código prohibido
├── .env.example         # variables de entorno (copiar a .env)
├── README.md
├── MANUAL.md
└── ESPECIFICACION.md    # especificación original del ejercicio
```
