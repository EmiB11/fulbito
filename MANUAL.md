# Manual de Fulbito

Guía para usar la aplicación sin saber programar. Si algo de este manual no
coincide con lo que ves en pantalla, avisá: solo se documenta lo que la app
realmente hace.

---

## Para qué sirve

Fulbito sirve para **reservar un turno en una cancha de fútbol** y para
**gestionar esas reservas** desde un panel: buscarlas, filtrarlas, cancelarlas
y marcar la seña como pagada.

Hay tres pantallas:

- **Nueva reserva** (`/reservas/nueva`): el formulario para reservar.
- **Reservas** (`/reservas`): el panel con el listado de todas las reservas.
- **Asistente** (`/asistente`): un chat, como WhatsApp, donde le pedís el
  turno con palabras y él lo reserva por vos.

---

## Cómo levantarla y entrar

1. Asegurate de tener **Node.js** instalado (versión 20 o superior) y, si
   querés que los datos se guarden de verdad, **PostgreSQL**.
2. Abrí una terminal (carpeta del proyecto) y ejecutá:

   ```bash
   npm install
   npm run dev
   ```

3. Esperá a que aparezca algo como `Fulbito API escuchando en
http://localhost:3001/api` y `Local: http://localhost:5173`.
4. Abrí **http://localhost:5173** en el navegador. Listo.

> **Importante:** el servidor lee el archivo `.env` **solo al arrancar**. Si
> ya lo tenías corriendo cuando lo creaste, detenilo con `Ctrl+C` y volvé a
> correr `npm run dev`.

### Para que los datos no se pierdan (PostgreSQL)

Con los pasos de arriba, si no hay base configurada, las reservas se guardan
**en memoria**: si reiniciás la app (`Ctrl+C` y otra vez `npm run dev`),
vuelven los datos de ejemplo. Para que todo **quede guardado en PostgreSQL**,
hacé estos pasos **una sola vez**, antes del primer `npm run dev`:

1. Copiá el archivo `.env.example` como `.env` (en Windows:
   `copy .env.example .env`) y completá la contraseña de PostgreSQL en la
   línea `DATABASE_URL`.
2. Ejecutá:

   ```bash
   npm run db:setup
   ```

   (crea la base, las tablas y, si la base está vacía, los datos de ejemplo).

3. Ahora sí, `npm run dev`. En la terminal vas a ver
   `(datos en PostgreSQL)` y, al reiniciar, **todo lo guardado sigue ahí**.

---

## Flujos paso a paso

### 1. Hacer una reserva

![Reserva confirmada con enlace al panel](docs/capturas/01-hacer-reserva.png)

1. Entrá a **Nueva reserva** (arriba a la izquierda).
2. Elegí la **Cancha** (aparecen con su precio por hora).
3. Elegí la **Fecha** (con el calendario o tipeándola). No se puede reservar
   en fechas pasadas.
4. Aparecen los **Horarios** de 16:00 a 23:00, cargados desde el servidor:
   - los **libres** se pueden elegir;
   - los **ocupados** aparecen tachados, con la leyenda "(ocupado)" y sin
     poder elegirse.
5. Tipeá **Nombre y apellido** y **Teléfono** (solo números).
6. Tocá **Reservar** (o presioná Enter).
7. Si todo está bien, arriba del formulario aparece el mensaje
   _"¡Reserva confirmada para [fecha] a las [hora]!"_ con el enlace
   **Ver en el panel**, tal como se ve en la captura.

La seña se abona en el lugar: la reserva queda **confirmada** con seña
**pendiente** hasta que el encargado la marque como pagada.

### 2. Buscar y filtrar reservas

![Panel con una reserva encontrada por búsqueda](docs/capturas/02-buscar-y-filtrar.png)

1. Entrá a **Reservas** (arriba). Se ve el listado con todas las reservas.
2. Para **buscar por nombre**, escribí en _Buscar por nombre_. La lista se
   actualiza sola al dejar de escribir (tras unos instantes) y en la barra de
   direcciones aparece el filtro (por ejemplo `?q=Ana`).
3. Para **filtrar**, usá los tres campos de al lado:
   - **Fecha**: solo las reservas de ese día;
   - **Cancha**: solo las de esa cancha;
   - **Estado**: Todas / Confirmadas / Canceladas.
4. El contador _"N reservas"_ indica cuántos resultados hay, y abajo está la
   paginación (**Anterior** / **Página X de Y** / **Siguiente**).
5. Si querés volver a la lista completa, tocá **Limpiar filtros**.

### 3. Compartir un enlace con filtros

![Panel abierto directamente con un enlace que ya trae los filtros](docs/capturas/03-enlace-con-filtros.png)

Los filtros y la página viven en la **barra de direcciones**:

1. Aplicá los filtros que quieras (por ejemplo fecha y cancha), como en el
   paso anterior.
2. **Copiá la URL** de la barra de direcciones (por ejemplo
   `http://localhost:5173/reservas?fecha=2027-02-02&cancha=cancha-1`).
3. Pegala en otro navegador, en un mensaje o en otra pestaña: al abrirla se
   ve **exactamente la misma vista**, con esos filtros ya aplicados (es lo que
   muestra la captura).
4. Los botones **atrás** y **adelante** del navegador también funcionan para
   volver a los filtros anteriores.

### 4. Cancelar una reserva

![Fila de reserva cancelada en el panel](docs/capturas/04-cancelar-reserva.png)

1. Entrá a **Reservas** y, si hace falta, **buscá la reserva** por nombre.
2. En la columna **Acciones** de esa fila, tocá **Cancelar**.
3. La fila cambia **al instante** a _Cancelada_ (eso es la actualización
   optimista) y así queda guardada. La reserva cancelada **libera su horario**:
   alguien más ya puede reservarlo.
4. Las reservas que ya están canceladas no muestran botones de acción.

### 5. Marcar una seña como pagada

![Fila con la seña marcada como pagada](docs/capturas/05-marcar-sena-pagada.png)

1. Entrá a **Reservas** y buscá la reserva por nombre.
2. En la columna **Acciones**, tocá **Marcar seña pagada**.
3. La columna **Seña** pasa a _Pagada_ al instante (también es optimista) y el
   botón desaparece, porque la acción ya no corresponde.

### 6. Reservar con el asistente por chat

![Conversación con el asistente que termina en reserva confirmada](docs/capturas/06-asistente.png)

1. Entrá a **Asistente** (arriba, al lado de Reservas).
2. Escribí el pedido como lo dirías por WhatsApp, por ejemplo
   _"¿Hay cancha mañana a las 21?"_, y tocá **Enviar** (o presioná Enter).
3. El asistente responde si ese turno está libre, por ejemplo _"Encontré
   lugar: Cancha 1 el … a las 21:00 está libre. ¿Confirmo la reserva?"_.
   Si está ocupado, lista otros turnos libres del mismo día.
4. Respondé **sí** (con acento o sin acento).
5. Decí tu **nombre y teléfono**, por ejemplo _"Ana Pérez 1199887766"_, y
   recibís la confirmación _"¡Listo! Reserva confirmada…"_.
6. La reserva **no vive en el chat**: aparece en **Reservas** como cualquier
   otra, con seña pendiente.

Detalles útiles:

- También se entienden fechas como _hoy_, _mañana_, _pasado mañana_ o
  _2030-06-10_, y los tipos _fútbol 5_ y _fútbol 7_.
- Si cambias de idea, pedí otra fecha u horario en cualquier momento y el
  asistente vuelve a ofrecerte turnos.
- El chat recuerda lo que le pediste mientras la conversación dure; si
  reiniciás el servidor, la conversación empieza de cero (las reservas hechas
  no se pierden).
- La disponibilidad no la decide el chat: la consulta al mismo sistema que
  usa el formulario, así que nunca te ofrece un turno ocupado.

---

## Errores comunes y qué hacer

| Qué ves                                                                                                                                                                                     | Por qué pasa                                                                                                                     | Qué hacer                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _"Ese horario ya está reservado"_ debajo de Horario (y se refrescan los turnos)                                                                                                             | Alguien (o vos, en otra pestaña) reservó ese turno mientras completabas el formulario                                            | Elegí otro horario libre; los ocupados aparecen tachados con "(ocupado)"                                                                                                      |
| _"Ese horario acaba de ocuparse, elegí otro"_                                                                                                                                               | Al actualizar la disponibilidad, el turno que habías elegido resultó ocupado                                                     | Elegí otro horario libre                                                                                                                                                      |
| Mensajes en rojo junto a un campo: _"Elegí una cancha"_, _"La fecha no puede ser pasada"_, _"Ingresá un teléfono válido (solo números)"_, _"El nombre debe tener entre 2 y 60 caracteres"_… | Los datos no pasan la validación (la misma que aplica el servidor)                                                               | Corregí el campo señalado; el foco salta solo al primer campo con error. Los mensajes son los mismos que usa el servidor, así que no hay sorpresas al enviar                  |
| _"No se pudo guardar el cambio. Probá de nuevo."_ en un aviso rojo al cancelar o marcar una seña, y **la fila vuelve a como estaba**                                                        | La aplicación está corriendo con la variable `SIMULAR_FALLO=true` (sirve para probar este caso)                                  | Detené la terminal (`Ctrl+C`) y volvé a correr `npm run dev` **sin** esa variable; probá de nuevo. Si no hay ninguna variable rara, revisá que la terminal no muestre errores |
| _"No hay reservas con esos filtros"_ en el panel                                                                                                                                            | Los filtros activos no dejaron resultados                                                                                        | Tocá **Limpiar filtros** o aflojá alguno (por ejemplo quitá la fecha)                                                                                                         |
| _"No hay horarios libres para esa fecha"_ en el formulario                                                                                                                                  | Ese día ya tiene todos los turnos ocupados en esa cancha                                                                         | Probá con otra fecha u otra cancha                                                                                                                                            |
| En el chat: _"No pudimos enviar el mensaje."_ con botón **Reintentar**                                                                                                                      | Falló la conexión con el servidor en ese momento                                                                                 | Tocá **Reintentar**; si insiste, revisá que la terminal siga corriendo `npm run dev`                                                                                          |
| El asistente responde _"Ese horario está ocupado"_ y lista otros turnos libres                                                                                                              | Ese turno ya estaba reservado (lo consulta al mismo sistema que usa el formulario)                                               | Decile otra fecha u horario, por ejemplo _"mejor el sábado a las 20"_                                                                                                         |
| El asistente responde _"Elegí un horario entre 16:00 y 23:00"_                                                                                                                              | Pediste un turno fuera del horario de atención (por ejemplo "a las 9")                                                           | Pedile un turno entre las 16:00 y las 23:00                                                                                                                                   |
| El asistente responde _"La fecha no puede ser pasada"_                                                                                                                                      | El pedido traía una fecha pasada                                                                                                 | Pedile una fecha de hoy en adelante                                                                                                                                           |
| _"No pudimos cargar las reservas."_ / _"No pudimos cargar los horarios."_ con botón **Reintentar**                                                                                          | Falló la conexión con el servidor en ese momento                                                                                 | Tocá **Reintentar**; si insiste, revisá que la terminal siga corriendo `npm run dev`                                                                                          |
| _"No pudimos cargar las canchas. Revisá que el servidor esté corriendo."_                                                                                                                   | El servidor no está levantado                                                                                                    | Ejecutá `npm run dev` en la terminal y recargá la página                                                                                                                      |
| La terminal muestra _"No se pudo abrir la base de datos de PostgreSQL"_ y el servidor no arranca                                                                                            | La contraseña o la URL de `DATABASE_URL` (en `.env`) están mal, falta la base o el servidor de PostgreSQL está apagado           | Revisá la contraseña en `.env`, que PostgreSQL esté corriendo y ejecutá `npm run db:setup` una vez; después `npm run dev`                                                     |
| Apretás **Reservar** y no pasa nada visible                                                                                                                                                 | Los errores se muestran **arriba, junto a cada campo** (por ejemplo junto a Teléfono), y el foco salta al primer campo con error | Mirá los mensajes en rojo junto a los campos y completá lo que falte                                                                                                          |

---

## Para quienes mantienen la manual

- Las capturas de arriba se regeneran con un comando (usa la app real, no
  imágenes inventadas):

  ```bash
  npm run capturas
  ```

  y se guardan en `docs/capturas/`.

- Para verificar que todo sigue funcionando:

  ```bash
  npm run check   # tipos y reglas
  npm test        # tests unitarios
  npm run e2e     # prueba de punta a punta
  ```
