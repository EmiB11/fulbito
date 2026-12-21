/** Horario de atención: turnos de 60 minutos entre las 16:00 y las 24:00. */
export const HORA_INICIO = 16;
export const HORA_FIN = 23; // el último turno empieza a las 23:00 y termina a las 24:00
export const DURACION_TURNO_MIN = 60;

/** Cantidad de reservas por página del panel, por defecto. */
export const POR_PAGINA_DEFECTO = 10;

/** Tipos de cancha del catálogo. */
export const TIPOS_CANCHA = ['futbol5', 'futbol7'] as const;

/** Estados posibles de una reserva. Una reserva cancelada libera su turno. */
export const ESTADOS_RESERVA = ['confirmada', 'cancelada'] as const;

/** Estados posibles de la seña de una reserva. */
export const ESTADOS_SENA = ['pendiente', 'pagada'] as const;

const reloj = (hora: number): string => `${String(hora).padStart(2, '0')}:00`;

/** Turnos posibles: ["16:00", "17:00", …, "23:00"]. */
export const HORARIOS: readonly string[] = Array.from(
  { length: HORA_FIN - HORA_INICIO + 1 },
  (_, indice) => reloj(HORA_INICIO + indice),
);
