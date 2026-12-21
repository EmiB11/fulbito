# CanchaYa — Especificación del MVP (reto técnico)

> Este documento es la fuente de verdad del proyecto. Léelo completo antes de hacer cualquier cosa.
> Idioma de la interfaz, README y manual: **español (es-AR)**. Nombres de dominio en español (`Reserva`, `Cancha`), términos técnicos en inglés.

---

## 0. Cómo debes trabajar (obligatorio)

La persona dueña de este proyecto tiene que **defenderlo en vivo**: explicar su propio código y hacer un cambio en vivo de 20 a 25 minutos. Por eso:

1. **Entender.** Lee este documento. Si algo es ambiguo, haz preguntas antes de asumir.
2. **Diseñar.** Presenta un plan: estructura de carpetas, esquema de datos, orden de trabajo por fases y decisiones técnicas. **Espera aprobación explícita ("aprobado") antes de escribir código.**
3. **Implementar por fases** (sección 12). Cada fase termina con: tests en verde, `npm run check` en verde y un commit.
4. **Explicar.** Al cerrar cada fase, resume en 5 líneas qué hiciste y por qué, para que la persona pueda explicarlo.

Reglas de código:
- Código simple y legible antes que ingenioso. Nada de abstracciones que no se necesiten.
- No agregues librerías sin justificarlas. Menos dependencias = más fácil de defender.
- Cada decisión importante se anota para el README (sección 10).
- Nunca inventes funcionalidades en el manual ni en el README: describe solo lo que la app hace.

---

## 1. Contexto del reto

Entrega de un MVP para una plaza de **desarrollador fullstack TypeScript/React**.

- Frontend: **React + TypeScript**. Backend: **Node.js + TypeScript**.
- Plazo: 10 días. Esfuerzo estimado: **12 a 16 horas**.
- Prefieren el **núcleo obligatorio completo en una función pequeña** a muchas pantallas a medias.
- Evaluación (sobre 100): núcleo 30 · calidad técnica 15 · idea 10 · manual 15 · repositorio/README/uso de IA 10 · defensa 20.
- Con el núcleo a medias, el máximo es 50. Un único commit (o historial aplastado) baja la nota.

---

## 2. Problema e idea

**Problema.** Los dueños y encargados de canchas de fútbol 5 gestionan los turnos a mano: llamadas, WhatsApp y cuaderno. Repiten las mismas preguntas todo el día, se pisan reservas, se pierden turnos y se pierden clientes que no reciben respuesta rápida.

**Idea: CanchaYa.** Un sistema de turnos para canchas de fútbol, con un asistente de IA que atiende y reserva por chat (WhatsApp a futuro).

**Lo que ya existe.** Hay plataformas como Alquila Tu Cancha. El aporte de CanchaYa: el cliente no instala ni registra nada (todo por chat) y está pensado para complejos chicos que hoy usan cuaderno y mensajes. La IA solo **interpreta mensajes**; **el sistema decide la disponibilidad**.

**Función principal del MVP:** *reservar un turno de cancha y gestionarlo desde un panel de reservas.* El núcleo obligatorio de la plaza se demuestra dentro de esta función. El asistente de IA es una capa opcional al final (fase 8).

---

## 3. Alcance del MVP

### Entra
- Catálogo de canchas (datos semilla).
- Formulario de nueva reserva con horarios disponibles.
- Panel de reservas: listado con filtros, búsqueda y paginación.
- Cancelar una reserva y marcar la seña como pagada (actualización optimista).
- Validación compartida cliente/servidor.
- Prueba de punta a punta del flujo principal.
- README, MANUAL.md con capturas reales.
- (Opcional, fase 8) Chat web con asistente que arma una reserva.

### Queda fuera (documentarlo en el README como "para después")
- Conexión real con WhatsApp Business API.
- Cobro de seña con link de pago.
- Recordatorios automáticos y lista de espera.
- Varios complejos, usuarios y roles, login.
- Estadísticas de ocupación e ingresos.
- Torneos y otros deportes.

---

## 4. Núcleo obligatorio (cada punto debe verse funcionando o tener una prueba)

| # | Requisito | Dónde se implementa | Cómo se demuestra |
|---|---|---|---|
| 1 | TypeScript estricto en cliente y servidor, sin `any` explícito ni `@ts-ignore` | `tsconfig` estricto + ESLint en todo el repo | `npm run check` falla si aparece `any`/`@ts-ignore` |
| 2 | Mismo esquema de validación entre formulario y API; un dato inválido que se salta el cliente lo rechaza el servidor **con el mismo mensaje** | `packages/shared` (Zod) usado por el formulario y por `POST /api/reservas` | Test de API con datos inválidos: el mensaje es idéntico al del esquema |
| 3 | Actualización optimista con reversión y aviso si el servidor falla, con forma documentada de provocar el fallo | Panel: cancelar reserva y marcar seña (TanStack Query `onMutate`/`onError`) | Test de componente + `SIMULAR_FALLO=true` documentado |
| 4 | Filtros y página del listado en la URL; enlace compartible y "atrás" funciona | Panel de reservas (`useSearchParams`) | Test de componente + paso en e2e |
| 5 | Búsqueda/filtro que descarta respuestas viejas, con prueba de respuestas en desorden | Búsqueda por nombre en el panel | Test con respuestas simuladas fuera de orden |
| 6 | Estados de carga, error y vacío en las vistas que piden datos | Listado, horarios disponibles, chat | Tests + capturas en el manual |
| 7 | Flujo principal usable solo con teclado, foco visible, etiquetas en los campos | Formulario de reserva y panel | Test e2e que reserva usando solo teclado |
| 8 | Prueba punta a punta (Playwright) del flujo principal; todo se levanta con un comando | `e2e/` | `npm run e2e` levanta todo y corre |

---

## 5. Stack

| Capa | Tecnología |
|---|---|
| Monorepo | npm workspaces: `packages/shared`, `apps/server`, `apps/client`, `e2e` |
| Cliente | Vite, React 18, TypeScript, React Router (`useSearchParams`), TanStack Query, React Hook Form + `@hookform/resolvers/zod`, CSS simple (CSS modules o Tailwind; elegir uno y justificar) |
| Servidor | Node 20+, Express, TypeScript, Zod, `tsx` para desarrollo |
| Persistencia | **Repositorio en memoria con datos semilla**, detrás de una interfaz (`ReservaRepository`), para no necesitar una base de datos y poder levantar todo con un comando. Documentar en el README que se puede cambiar por PostgreSQL. |
| Tests | Vitest (shared, server con Supertest, client con Testing Library) y Playwright (e2e) |
| Calidad | ESLint + `@typescript-eslint`, Prettier |

### Estructura propuesta
```
canchaya/
├── apps/
│   ├── client/          # React + Vite
│   └── server/          # Express
├── packages/
│   └── shared/          # esquemas Zod, tipos y constantes (fuente única)
├── e2e/                 # Playwright
├── docs/capturas/       # capturas generadas por script
├── README.md
├── MANUAL.md
├── ESPECIFICACION.md    # este documento
└── package.json
```

### Scripts obligatorios (raíz)
| Comando | Qué hace |
|---|---|
| `npm install && npm run dev` | Levanta cliente y servidor con datos semilla |
| `npm run check` | `tsc` en todos los paquetes + ESLint + búsqueda de `any`, `@ts-ignore` y `@ts-expect-error` (falla si encuentra) |
| `npm test` | Tests unitarios y de integración |
| `npm run e2e` | Levanta todo automáticamente (`webServer` de Playwright) y corre la prueba de punta a punta |
| `npm run capturas` | Genera las capturas del manual con Playwright desde la app real |

---

## 6. Modelo de datos

```ts
type Cancha = {
  id: string;
  nombre: string;            // "Cancha 1"
  tipo: 'futbol5' | 'futbol7';
  precioPorHora: number;     // ARS
  activa: boolean;
};

type Reserva = {
  id: string;
  canchaId: string;
  fecha: string;             // "YYYY-MM-DD"
  horaInicio: string;        // "HH:mm", turnos de 60 min
  nombreCliente: string;
  telefono: string;
  estado: 'confirmada' | 'cancelada';
  estadoSena: 'pendiente' | 'pagada';
  creadaEn: string;          // ISO
};
```

**Reglas de negocio**
- Horario de atención: **16:00 a 24:00**, turnos de 60 minutos (`16:00`, `17:00`, … `23:00`). Constantes en `shared`.
- No pueden existir dos reservas **confirmadas** para la misma cancha, fecha y hora (devolver 409). Una reserva cancelada libera el turno.
- No se puede reservar en una fecha pasada.
- **Datos semilla:** 3 canchas y al menos 30 reservas repartidas en varias fechas, canchas y estados (necesario para probar paginación de 10 por página, filtros y vacío).

---

## 7. Validación compartida (punto 2)

Un único esquema en `packages/shared`:

```ts
// referencia de reglas, mensajes en español
canchaId:      string no vacío            → "Elegí una cancha"
fecha:         YYYY-MM-DD, no pasada      → "Ingresá una fecha válida" / "La fecha no puede ser pasada"
horaInicio:    HH:mm dentro del horario   → "Elegí un horario entre 16:00 y 23:00"
nombreCliente: 2 a 60 caracteres          → "El nombre debe tener entre 2 y 60 caracteres"
telefono:      +?, 8 a 15 dígitos         → "Ingresá un teléfono válido (solo números)"
```

- El formulario usa `zodResolver(reservaInputSchema)`.
- El servidor valida el body con **el mismo esquema** y responde `400`:
  ```json
  { "codigo": "VALIDACION", "errores": [{ "campo": "telefono", "mensaje": "Ingresá un teléfono válido (solo números)" }] }
  ```
- Los mensajes viven **solo** en `shared`. Nunca se duplican en cliente ni servidor.
- Test obligatorio: enviar directo a la API un dato inválido y comprobar que el mensaje recibido es **exactamente** el que define el esquema.

---

## 8. API

Base: `/api`. Formato de error común: `{ codigo, mensaje }` (o `errores[]` en validación).

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/canchas` | Lista de canchas activas |
| GET | `/disponibilidad?fecha=&canchaId=` | Horarios libres y ocupados de la cancha en la fecha |
| GET | `/reservas?fecha=&canchaId=&estado=&q=&pagina=&porPagina=` | Listado filtrado y paginado → `{ items, total, pagina, porPagina }` (`q` busca por nombre del cliente, sin distinguir mayúsculas; `porPagina` por defecto 10) |
| POST | `/reservas` | Crea reserva (valida con el esquema compartido). `201`, `400` validación, `409 TURNO_OCUPADO` |
| PATCH | `/reservas/:id` | Actualiza `estado` y/o `estadoSena`. `404 RESERVA_NO_ENCONTRADA` |

**Variables de entorno** (documentar en `.env.example` y README):
| Variable | Efecto |
|---|---|
| `PORT` | Puerto del servidor |
| `LATENCIA_MS` | Retraso artificial en respuestas (para ver estados de carga) |
| `SIMULAR_FALLO` | Si es `true`, `PATCH /reservas/:id` responde `500`. **Es la forma documentada de provocar el fallo del punto 3.** |

Estructura del servidor: `routes → controllers → services → repository`. Middleware de validación genérico que recibe un esquema Zod. Manejador de errores central.

---

## 9. Pantallas y comportamiento

### 9.1 Layout
Barra de navegación (Nueva reserva · Reservas · Asistente, este último solo si se hace la fase 8), enlace "saltar al contenido" y región de avisos con `aria-live`.

### 9.2 `/reservas/nueva` — Formulario de reserva (puntos 2, 6, 7)
- Campos: cancha (select), fecha, hora (opciones según disponibilidad real, consultada al servidor), nombre, teléfono.
- Cada campo con `<label>` asociado y mensaje de error enlazado (`aria-describedby`, `aria-invalid`).
- Al cambiar cancha o fecha se piden los horarios: estado de **carga**, **error con "Reintentar"** y **vacío** ("No hay horarios libres para esa fecha").
- Enviar con Enter. Foco visible en todos los elementos. Al enviar con error, el foco va al primer campo inválido.
- Éxito: aviso de confirmación y enlace al panel. Si el servidor responde 409, mostrar el mensaje y refrescar los horarios.

### 9.3 `/reservas` — Panel (puntos 3, 4, 5, 6)
- **Filtros en la URL:** `fecha`, `cancha`, `estado`, `q`, `pagina`. Los valores por defecto no se escriben. Cambiar un filtro vuelve a `pagina=1`. Abrir el enlace en otra pestaña reproduce la misma vista. "Atrás" y "adelante" del navegador funcionan.
- **Búsqueda por nombre** con *debounce* (~300 ms). Solo se muestra el resultado de la **última** búsqueda: las respuestas viejas se descartan (clave de consulta por parámetros y cancelación con `AbortSignal`).
- **Acciones por fila:** *Cancelar* y *Marcar seña pagada*, ambas con **actualización optimista**: la fila cambia al instante; si el servidor falla, se revierte y aparece un aviso (`role="alert"`) con el motivo. Al terminar se revalida la lista.
- **Estados:** carga, error con "Reintentar" y vacío ("No hay reservas con esos filtros" + botón "Limpiar filtros").
- Paginación con botones accesibles (anterior/siguiente, página actual indicada).

### 9.4 Accesibilidad (punto 7)
Elementos interactivos reales (`button`, `a`, `select`, `input`), orden de tabulación lógico, foco visible con buen contraste, etiquetas en todos los campos, avisos con `aria-live`. Sin `div` clickeables.

---

## 10. Pruebas (cada una mapea a un punto del núcleo)

**shared** (Vitest): casos válidos e inválidos del esquema; mensajes exactos.

**server** (Vitest + Supertest):
- Validación: dato inválido → 400 con el mismo mensaje que el esquema (punto 2).
- Superposición → 409.
- Listado: filtros, búsqueda y paginación.
- `PATCH` normal y con `SIMULAR_FALLO=true` → 500 (punto 3).

**client** (Vitest + Testing Library + fetch simulado):
- **Respuestas en desorden** (punto 5): la primera petición tarda más que la segunda; la pantalla muestra el resultado de la segunda.
- **Optimista con reversión** (punto 3): la fila cambia al instante; ante un fallo vuelve al estado anterior y aparece el aviso.
- **URL** (punto 4): al cambiar filtros y página, la URL se actualiza; al cargar con parámetros, la vista los refleja.
- **Estados** (punto 6) y **etiquetas accesibles** (punto 7, `getByLabelText`).

**e2e** (Playwright, `npm run e2e`):
1. Flujo principal: reservar → verla en el listado → cancelarla.
2. Reserva usando **solo teclado** (`Tab`, `Enter`, flechas; sin clics del mouse).
3. Filtros en la URL: aplicar un filtro, recargar y comprobar que se mantiene.

---

## 11. Git

- Repositorio con **historial real y frecuente**: apunta a 30 commits o más, uno por cambio lógico. **Prohibido** aplastar el historial o hacer un único commit final.
- Mensajes en español con verbo al inicio: `Agrega esquema compartido de reserva`, `Corrige filtro de fecha`, `Documenta tabla del núcleo`.
- Un commit por paso significativo dentro de cada fase. Nunca commits con tests rotos.
- Rama `main`. Opcional: ramas cortas por fase.

---

## 12. Plan de trabajo por fases (~12–16 h)

| Fase | Contenido | Horas |
|---|---|---|
| 0 | Monorepo, TypeScript estricto, ESLint (`no-explicit-any`, `ban-ts-comment`), Prettier, scripts, `npm run check` | 1 |
| 1 | `shared`: tipos, constantes de horario, esquemas Zod y sus tests | 1.5 |
| 2 | Servidor: repositorio en memoria + datos semilla, servicios, endpoints, errores, `LATENCIA_MS` y `SIMULAR_FALLO`, tests | 2.5 |
| 3 | Cliente base y formulario de reserva (puntos 2, 6, 7) | 3 |
| 4 | Panel: listado, filtros y página en URL, búsqueda con descarte de respuestas viejas (puntos 4, 5, 6) | 3 |
| 5 | Actualización optimista con reversión y aviso (punto 3) | 1.5 |
| 6 | Playwright (punto 8) y script de capturas | 1.5 |
| 7 | README y MANUAL.md | 1.5 |
| 8 | **Opcional, solo si todo lo anterior está terminado y en verde:** asistente de IA | 2 |

Si falta tiempo, se recorta la fase 8, **nunca** el núcleo.

---

## 13. Asistente de IA (fase 8, opcional)

- Pantalla `/asistente` con un chat web que simula WhatsApp.
- Endpoint `POST /api/asistente/mensaje` con `{ sesionId, mensaje }`.
- Un `Interprete` detrás de una interfaz: extrae `{ fecha, horaInicio, tipoCancha }` del texto libre ("¿hay cancha mañana a las 21?"). Implementación por defecto **sin API externa** (reglas y expresiones regulares); implementación opcional con un LLM si existe `LLM_API_KEY`.
- **La IA no decide la disponibilidad.** El interprete devuelve datos estructurados, se validan con el mismo esquema compartido, y el sistema consulta la disponibilidad y crea la reserva por el **mismo servicio** que usa el formulario.
- Estados de carga, error y vacío también en el chat. Alcance mínimo: entender el pedido, ofrecer horarios libres y confirmar la reserva.

---

## 14. README.md (entregable)

Secciones obligatorias:
1. **Cómo levantarlo:** `npm install && npm run dev` (y `npm run e2e`, `npm test`, `npm run check`).
2. **Qué problema resuelve CanchaYa.**
3. **Qué construí en este MVP y qué dejé para después** (listas de las secciones 3 y 13).
4. **Decisiones importantes:** monorepo, repositorio en memoria detrás de una interfaz, Zod compartido, TanStack Query, por qué la IA no decide la disponibilidad, etc.
5. **Cómo provocar el fallo del punto 3:** `SIMULAR_FALLO=true npm run dev`.
6. **Tabla "punto del núcleo → dónde se demuestra"** (archivo de código, test y comando) con los 8 puntos.
7. **Uso de IA** (ver abajo).

### Sección "Uso de IA" (la completa la persona, no el agente)
Debe declarar: herramientas usadas, para qué, y **al menos un ejemplo real de algo que la IA propuso y la persona corrigió**. El agente deja la plantilla y **no inventa el contenido**. Al final de cada fase, el agente aporta una nota con lo que propuso y lo que se ajustó, para que la persona la use.

---

## 15. MANUAL.md (entregable)

Escrito para alguien que **no programa**:
- Para qué sirve CanchaYa.
- Cómo entrar (la URL local y cómo levantarla, en pasos simples).
- Flujos paso a paso **con capturas reales** (generadas con `npm run capturas`): hacer una reserva, buscar y filtrar reservas, compartir un enlace con filtros, cancelar una reserva, marcar una seña como pagada.
- Errores comunes y qué hacer: horario ocupado, datos inválidos, "no se pudo guardar" y reintentar, lista vacía.
- **Regla estricta:** si el manual describe algo que la app no hace, baja la nota. Solo documentar lo que existe y funciona.

---

## 16. Definición de terminado (checklist)

- [ ] `npm install && npm run dev` levanta todo sin pasos extra.
- [ ] `npm run check` en verde: sin `any` explícito ni `@ts-ignore`.
- [ ] `npm test` y `npm run e2e` en verde.
- [ ] Los 8 puntos del núcleo se ven funcionando o tienen su prueba, y están en la tabla del README.
- [ ] Historial de commits real (30 o más) con avance visible.
- [ ] README completo, con tabla del núcleo y sección "Uso de IA" completada por la persona.
- [ ] MANUAL.md con capturas reales y sin funciones inventadas.
- [ ] La persona puede explicar cada archivo y hacer un cambio en vivo en 20–25 minutos.
- [ ] Repositorio accesible para el equipo (público o con acceso concedido).