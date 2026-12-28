-- Esquema de Fulbito en PostgreSQL.
--
-- `fecha` y `hora_inicio` se guardan como texto: en la aplicación ya son
-- cadenas ISO ("2027-02-02", "21:00"), se comparan y ordenan directamente
-- y así no hay conversiones de zona horaria en el medio.

CREATE TABLE IF NOT EXISTS canchas (
  id              TEXT PRIMARY KEY,
  nombre          TEXT NOT NULL,
  tipo            TEXT NOT NULL CHECK (tipo IN ('futbol5', 'futbol7')),
  precio_por_hora INTEGER NOT NULL,
  activa          BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS reservas (
  id              TEXT PRIMARY KEY,
  cancha_id       TEXT NOT NULL REFERENCES canchas (id),
  fecha           TEXT NOT NULL,
  hora_inicio     TEXT NOT NULL,
  nombre_cliente  TEXT NOT NULL,
  telefono        TEXT NOT NULL,
  estado          TEXT NOT NULL CHECK (estado IN ('confirmada', 'cancelada')),
  estado_sena     TEXT NOT NULL CHECK (estado_sena IN ('pendiente', 'pagada')),
  creada_en       TIMESTAMPTZ NOT NULL
);

-- Consulta clásica del panel: reservas de una cancha en una fecha.
CREATE INDEX IF NOT EXISTS reservas_cancha_fecha_hora_idx
  ON reservas (cancha_id, fecha, hora_inicio);

-- Consulta de disponibilidad por fecha y orden del listado.
CREATE INDEX IF NOT EXISTS reservas_fecha_idx ON reservas (fecha);
