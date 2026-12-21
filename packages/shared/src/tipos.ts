import type { ESTADOS_RESERVA, ESTADOS_SENA, TIPOS_CANCHA } from './constantes';

export type TipoCancha = (typeof TIPOS_CANCHA)[number];
export type EstadoReserva = (typeof ESTADOS_RESERVA)[number];
export type EstadoSena = (typeof ESTADOS_SENA)[number];

export type Cancha = {
  id: string;
  nombre: string;
  tipo: TipoCancha;
  /** Precio por hora en pesos argentinos. */
  precioPorHora: number;
  activa: boolean;
};

export type Reserva = {
  id: string;
  canchaId: string;
  /** Fecha del turno en formato YYYY-MM-DD. */
  fecha: string;
  /** Hora de inicio del turno en formato HH:mm (turnos de 60 minutos). */
  horaInicio: string;
  nombreCliente: string;
  telefono: string;
  estado: EstadoReserva;
  estadoSena: EstadoSena;
  /** Momento de creación en formato ISO. */
  creadaEn: string;
};

export type HorarioDisponibilidad = {
  hora: string;
  /** true si el turno está libre para esa cancha y fecha. */
  libre: boolean;
};

export type Disponibilidad = {
  fecha: string;
  canchaId: string;
  horarios: HorarioDisponibilidad[];
};

export type ListadoReservas = {
  items: Reserva[];
  total: number;
  pagina: number;
  porPagina: number;
};

export type ErrorValidacion = {
  campo: string;
  mensaje: string;
};

/** Formato de error de la API: `VALIDACION` lleva `errores[]`; el resto, `mensaje`. */
export type ErrorApi = {
  codigo: string;
  mensaje?: string;
  errores?: ErrorValidacion[];
};
