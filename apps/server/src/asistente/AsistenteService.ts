import {
  type AsistenteRespuesta,
  type Reserva,
  type ReservaInput,
  type TipoCancha,
  fechaDeHoy,
  interpretacionSchema,
  reservaInputSchema,
} from '@fulbito/shared';

import { ErrorApi } from '../errores';
import type { ReservaService } from '../services/ReservaService';
import type { ContextoInterpretacion, Interprete } from './Interprete';

/** Lo que la conversación recuerda del pedido. */
type Datos = {
  fecha?: string;
  horaInicio?: string;
  tipoCancha?: TipoCancha;
  nombreCliente?: string;
  telefono?: string;
};

/** Turno propuesto al usuario, pendiente de confirmación. */
type Oferta = { canchaId: string; canchaNombre: string; fecha: string; horaInicio: string };

/** Pasos de la conversación (máquina de estados por sesión). */
type Estado =
  | { paso: 'esperando-pedido'; datos: Datos }
  | { paso: 'esperando-confirmacion'; datos: Datos; oferta: Oferta }
  | { paso: 'esperando-datos'; datos: Datos; oferta: Oferta }
  | { paso: 'reserva-hecha'; datos: Datos; reserva: Reserva };

/** Tope de sesiones en memoria: si crece, se descarta la más vieja. */
const LIMITE_SESIONES = 500;

/**
 * Conversación del asistente (spec 13).
 *
 * El `Interprete` solo propone datos estructurados del texto libre; ellos
 * se validan con `interpretacionSchema` (esquema compartido) y de ahí en
 * adelante **todo pasa por `ReservaService`**: la disponibilidad y la
 * creación de la reserva son las mismas que las del formulario. La IA no
 * decide nada.
 *
 * Las sesiones quedan en memoria: la conversación es volátil (como el
 * repositorio en memoria), pero las reservas que se crean quedan en el
 * repositorio configurado, sea PostgreSQL o memoria.
 */
export class AsistenteService {
  private readonly sesiones = new Map<string, Estado>();

  constructor(
    private readonly reservas: ReservaService,
    private readonly interprete: Interprete,
  ) {}

  /** Procesa un mensaje del chat y devuelve la respuesta del asistente. */
  async responder(sesionId: string, mensaje: string): Promise<AsistenteRespuesta> {
    const estado = this.obtenerSesion(sesionId);
    const contexto: ContextoInterpretacion = {
      hoy: fechaDeHoy(),
      esperandoDatos: estado.paso === 'esperando-datos',
    };

    // El intérprete propone; el esquema compartido valida. Si la lectura no
    // pasa, se responde con el MISMO mensaje que usarían el formulario y la
    // API (por ejemplo: "La fecha no puede ser pasada").
    const bruta = await this.interprete.interpretar(mensaje, contexto);
    const validacion = interpretacionSchema.safeParse(bruta);
    if (!validacion.success) {
      return this.responderCon(
        sesionId,
        validacion.error.issues[0]?.message ?? 'No entendí el mensaje',
      );
    }
    const lectura = validacion.data;

    // Se fusiona lo nuevo sobre lo recordado. El contacto solo se toma
    // cuando el asistente lo pidió (paso esperando-datos).
    const datos: Datos = { ...estado.datos };
    if (contexto.esperandoDatos) {
      if (lectura.nombreCliente !== undefined) datos.nombreCliente = lectura.nombreCliente;
      if (lectura.telefono !== undefined) datos.telefono = lectura.telefono;
    }
    if (lectura.fecha !== undefined) datos.fecha = lectura.fecha;
    if (lectura.horaInicio !== undefined) datos.horaInicio = lectura.horaInicio;
    if (lectura.tipoCancha !== undefined) datos.tipoCancha = lectura.tipoCancha;

    // Se recuerda el pedido aunque el paso no cambie (por ejemplo, cuando
    // el usuario manda solo el tipo de cancha y después la fecha).
    this.guardar(sesionId, { ...estado, datos } as Estado);

    const cambioDePedido =
      lectura.fecha !== undefined ||
      lectura.horaInicio !== undefined ||
      lectura.tipoCancha !== undefined;

    switch (estado.paso) {
      case 'reserva-hecha': {
        if (cambioDePedido) {
          return this.ofrecer(sesionId, datos);
        }
        const reserva = estado.reserva;
        const canchas = await this.reservas.listarCanchas();
        const cancha = canchas.find((posible) => posible.id === reserva.canchaId);
        const nombreCancha = cancha?.nombre ?? reserva.canchaId;
        return this.responderCon(
          sesionId,
          `Ya tenés una reserva en ${nombreCancha} el ${reserva.fecha} a las ${reserva.horaInicio}. ¿Querés otra? Decime fecha y horario.`,
        );
      }

      case 'esperando-pedido': {
        if (datos.fecha !== undefined && datos.horaInicio !== undefined) {
          return this.ofrecer(sesionId, datos);
        }
        return this.responderCon(sesionId, this.faltaElPedido(datos));
      }

      case 'esperando-confirmacion': {
        if (cambioDePedido) {
          return this.ofrecer(sesionId, datos);
        }
        if (lectura.confirmar === true) {
          // Si el contacto ya quedó guardado de una reserva anterior,
          // se crea directo sin volver a pedirlo.
          if (datos.nombreCliente !== undefined && datos.telefono !== undefined) {
            return this.crearReserva(sesionId, datos, estado.oferta);
          }
          this.guardar(sesionId, { paso: 'esperando-datos', datos, oferta: estado.oferta });
          return this.responderCon(
            sesionId,
            'Perfecto. Para terminar decime tu nombre y teléfono. Por ejemplo: «Ana Pérez 1199887766»',
          );
        }
        const oferta = estado.oferta;
        return this.responderCon(
          sesionId,
          `Todavía no reservé nada: ${oferta.canchaNombre} el ${oferta.fecha} a las ${oferta.horaInicio}. ¿Confirmo? Respondé «sí» o elegí otro horario.`,
        );
      }

      case 'esperando-datos': {
        if (cambioDePedido) {
          return this.ofrecer(sesionId, datos);
        }
        if (datos.nombreCliente !== undefined && datos.telefono !== undefined) {
          return this.crearReserva(sesionId, datos, estado.oferta);
        }
        return this.responderCon(sesionId, this.faltanDatos(datos));
      }
    }
  }

  /**
   * Consulta la disponibilidad con el MISMO servicio que usa el formulario
   * y propone el turno (o lista los libres si el pedido está ocupado).
   */
  private async ofrecer(sesionId: string, datos: Datos): Promise<AsistenteRespuesta> {
    const fecha = datos.fecha ?? '';
    const horaInicio = datos.horaInicio ?? '';

    const canchas = await this.reservas.listarCanchas();
    const candidatas = canchas.filter(
      (cancha) => datos.tipoCancha === undefined || cancha.tipo === datos.tipoCancha,
    );

    let oferta: Oferta | undefined;
    const libres: string[] = [];
    for (const cancha of candidatas) {
      const disponibilidad = await this.reservas.obtenerDisponibilidad(fecha, cancha.id);
      for (const turno of disponibilidad.horarios) {
        if (!turno.libre) continue;
        if (turno.hora === horaInicio && oferta === undefined) {
          oferta = { canchaId: cancha.id, canchaNombre: cancha.nombre, fecha, horaInicio };
        }
        libres.push(`${cancha.nombre} a las ${turno.hora}`);
      }
    }

    if (oferta !== undefined) {
      this.guardar(sesionId, { paso: 'esperando-confirmacion', datos, oferta });
      return this.responderCon(
        sesionId,
        `Encontré lugar: ${oferta.canchaNombre} el ${fecha} a las ${horaInicio} está libre. ¿Confirmo la reserva? Respondé «sí» para reservarla.`,
      );
    }

    this.guardar(sesionId, { paso: 'esperando-pedido', datos });
    if (libres.length === 0) {
      return this.responderCon(
        sesionId,
        'Ese horario está ocupado y ese día no quedan turnos libres. Decime otra fecha.',
      );
    }
    const lista = libres.slice(0, 6).join(' · ');
    return this.responderCon(
      sesionId,
      `Ese horario está ocupado. Quedan libres: ${lista}. Decime otra fecha u horario.`,
    );
  }

  /** Crea la reserva con el MISMO esquema y el MISMO servicio que el formulario. */
  private async crearReserva(
    sesionId: string,
    datos: Datos,
    oferta: Oferta,
  ): Promise<AsistenteRespuesta> {
    const entrada: ReservaInput = {
      canchaId: oferta.canchaId,
      fecha: oferta.fecha,
      horaInicio: oferta.horaInicio,
      nombreCliente: datos.nombreCliente ?? '',
      telefono: datos.telefono ?? '',
    };

    const validacion = reservaInputSchema.safeParse(entrada);
    if (!validacion.success) {
      return this.responderCon(
        sesionId,
        validacion.error.issues[0]?.message ?? 'Faltan datos para reservar',
      );
    }

    try {
      const reserva = await this.reservas.crearReserva(validacion.data);
      this.guardar(sesionId, { paso: 'reserva-hecha', datos, reserva });
      return {
        sesionId,
        respuesta: `¡Listo! Reserva confirmada: ${oferta.canchaNombre} el ${reserva.fecha} a las ${reserva.horaInicio}, a nombre de ${reserva.nombreCliente}. Queda con seña pendiente y la ves en el panel de Reservas.`,
        reserva,
      };
    } catch (error) {
      // Si alguien ocupó el turno mientras charlábamos, se vuelve a ofrecer
      // con la misma lógica del formulario (409 TURNO_OCUPADO).
      if (error instanceof ErrorApi && error.status === 409) {
        this.guardar(sesionId, { paso: 'esperando-pedido', datos });
        return this.ofrecer(sesionId, datos);
      }
      throw error;
    }
  }

  /** Qué le falta al pedido para poder buscar un turno. */
  private faltaElPedido(datos: Datos): string {
    const faltantes: string[] = [];
    if (datos.fecha === undefined) faltantes.push('la fecha');
    if (datos.horaInicio === undefined) faltantes.push('el horario');
    return `¡Hola! Soy el asistente de Fulbito. Para reservar necesito ${faltantes.join(' y ')}. Por ejemplo: «¿Hay cancha mañana a las 21?»`;
  }

  /** Qué le falta al contacto para crear la reserva. */
  private faltanDatos(datos: Datos): string {
    const faltantes: string[] = [];
    if (datos.nombreCliente === undefined) faltantes.push('el nombre');
    if (datos.telefono === undefined) faltantes.push('el teléfono');
    return `Para terminar necesito ${faltantes.join(' y ')}. Por ejemplo: «Ana Pérez 1199887766»`;
  }

  private responderCon(sesionId: string, respuesta: string): AsistenteRespuesta {
    return { sesionId, respuesta };
  }

  private obtenerSesion(sesionId: string): Estado {
    return this.sesiones.get(sesionId) ?? { paso: 'esperando-pedido', datos: {} };
  }

  private guardar(sesionId: string, estado: Estado): void {
    // Sesiones en memoria: si se pasa del tope, se descarta la más vieja.
    if (!this.sesiones.has(sesionId) && this.sesiones.size >= LIMITE_SESIONES) {
      const masVieja = this.sesiones.keys().next().value;
      if (masVieja !== undefined) this.sesiones.delete(masVieja);
    }
    this.sesiones.set(sesionId, estado);
  }
}
