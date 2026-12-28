import type {
  AsistenteMensaje,
  AsistenteRespuesta,
  Cancha,
  Disponibilidad,
  ListadoReservas,
  Reserva,
  ReservaInput,
  ReservaPatch,
} from '@fulbito/shared';

/**
 * Error de la API: siempre trae el `codigo` del servidor y, si la respuesta
 * fue de validación, los `errores` campo a campo (con los mensajes exactos
 * del esquema compartido).
 */
export class ErrorApiCliente extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    readonly errores: readonly { campo: string; mensaje: string }[],
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApiCliente';
  }
}

/** Respuesta de error cruda que devuelve la API. */
type RespuestaError = {
  codigo?: string;
  mensaje?: string;
  errores?: { campo: string; mensaje: string }[];
};

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, {
      headers: { 'Content-Type': 'application/json' },
      ...opciones,
    });
  } catch (error) {
    // Si la petición se canceló (AbortSignal), se propaga tal cual para que
    // TanStack Query la ignore: solo importa la última respuesta.
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ErrorApiCliente(0, 'SIN_CONEXION', [], 'No pudimos conectar con el servidor');
  }

  if (!respuesta.ok) {
    let cuerpo: RespuestaError = {};
    try {
      cuerpo = (await respuesta.json()) as RespuestaError;
    } catch {
      // Si el cuerpo no es JSON, se responde con el mensaje genérico.
    }
    throw new ErrorApiCliente(
      respuesta.status,
      cuerpo.codigo ?? 'ERROR_INTERNO',
      cuerpo.errores ?? [],
      cuerpo.mensaje ?? 'Error inesperado del servidor',
    );
  }

  return (await respuesta.json()) as T;
}

/** Endpoints de la API de Fulbito. */
export const api = {
  canchas: () => pedir<Cancha[]>('/api/canchas'),

  disponibilidad: (fecha: string, canchaId: string, signal?: AbortSignal) =>
    pedir<Disponibilidad>(`/api/disponibilidad?fecha=${fecha}&canchaId=${canchaId}`, { signal }),

  reservas: (consulta: string, signal?: AbortSignal) =>
    pedir<ListadoReservas>(`/api/reservas${consulta}`, { signal }),

  crearReserva: (datos: ReservaInput) =>
    pedir<Reserva>('/api/reservas', { method: 'POST', body: JSON.stringify(datos) }),

  actualizarReserva: (id: string, cambios: ReservaPatch) =>
    pedir<Reserva>(`/api/reservas/${id}`, { method: 'PATCH', body: JSON.stringify(cambios) }),

  asistenteMensaje: (datos: AsistenteMensaje) =>
    pedir<AsistenteRespuesta>('/api/asistente/mensaje', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
};
