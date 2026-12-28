import { asistenteMensajeSchema, type AsistenteRespuesta } from '@fulbito/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { crearApp } from './app';

const SESION_A = '3f1a2b3c-0000-4000-8000-00000000000a';
const SESION_B = '3f1a2b3c-0000-4000-8000-00000000000b';

type App = Awaited<ReturnType<typeof crearApp>>;

/** Envía un mensaje de chat y devuelve la respuesta del asistente. */
async function enviar(app: App, sesionId: string, mensaje: string) {
  return request(app).post('/api/asistente/mensaje').send({ sesionId, mensaje });
}

describe('POST /api/asistente/mensaje — validación compartida', () => {
  it('responde 400 con exactamente el mismo mensaje que define el esquema', async () => {
    const respuesta = await enviar(await crearApp(), SESION_A, '   ');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.codigo).toBe('VALIDACION');

    // El mensaje esperado sale del MISMO esquema que usa el cliente.
    const resultado = asistenteMensajeSchema.safeParse({ sesionId: SESION_A, mensaje: '   ' });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(respuesta.body.errores).toEqual([
      { campo: 'mensaje', mensaje: resultado.error.issues[0]?.message },
    ]);
    expect(resultado.error.issues[0]?.message).toBe(
      'Escribí un mensaje (entre 1 y 500 caracteres)',
    );
  });

  it('rechaza un identificador de sesión inválido', async () => {
    const respuesta = await enviar(await crearApp(), 'x', 'hola');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errores).toEqual([
      { campo: 'sesionId', mensaje: 'Ingresá un identificador de sesión válido' },
    ]);
  });
});

describe('POST /api/asistente/mensaje — flujo completo', () => {
  it('entiende el pedido, ofrece el turno, pide datos y crea la reserva', async () => {
    const app = await crearApp();

    // 1. Pedido libre: el interprete extrae datos y el servicio consulta disponibilidad.
    const pedido = await enviar(app, SESION_A, '¿Hay cancha el 2030-06-10 a las 21?');
    expect(pedido.status).toBe(200);
    expect(pedido.body.reserva).toBeUndefined();
    expect(pedido.body.respuesta).toContain('Encontré lugar');
    expect(pedido.body.respuesta).toContain('2030-06-10 a las 21:00');
    expect(pedido.body.respuesta).toContain('libre');

    // 2. Confirmación.
    const confirmacion = await enviar(app, SESION_A, 'sí');
    expect(confirmacion.body.respuesta).toContain('nombre y teléfono');

    // 3. Contacto: la reserva se crea por el MISMO servicio que el formulario.
    const creacion = await enviar(app, SESION_A, 'Ana Pérez 1199887766');
    expect(creacion.status).toBe(200);
    expect(creacion.body.respuesta).toContain('Reserva confirmada');
    expect(creacion.body.reserva).toMatchObject({
      fecha: '2030-06-10',
      horaInicio: '21:00',
      nombreCliente: 'Ana Pérez',
      telefono: '1199887766',
      estado: 'confirmada',
      estadoSena: 'pendiente',
    });

    // La reserva es visible en el panel: no vive en el chat, vive en el repositorio.
    const listado = await request(app).get('/api/reservas?fecha=2030-06-10&porPagina=50');
    expect(listado.body.total).toBe(1);
    expect(listado.body.items[0].nombreCliente).toBe('Ana Pérez');
  });

  it('entiende el ejemplo de la spec: "¿hay cancha mañana a las 21?"', async () => {
    const respuesta = await enviar(await crearApp(), SESION_A, '¿Hay cancha mañana a las 21?');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.respuesta).toContain('Encontré lugar');
  });

  it('respeta el tipo de cancha pedido', async () => {
    const respuesta = await enviar(
      await crearApp(),
      SESION_A,
      '¿Hay cancha el 2030-06-10 a las 21 de fútbol 7?',
    );

    expect(respuesta.body.respuesta).toContain('Cancha 3');
    expect(respuesta.body.respuesta).not.toContain('Cancha 1');
  });

  it('ofrece otros turnos cuando el pedido está ocupado en todas las canchas', async () => {
    const app = await crearApp();
    for (const canchaId of ['cancha-1', 'cancha-2', 'cancha-3']) {
      await request(app).post('/api/reservas').send({
        canchaId,
        fecha: '2030-07-01',
        horaInicio: '21:00',
        nombreCliente: 'Ocupante Uno',
        telefono: '1122334455',
      });
    }

    const respuesta = await enviar(app, SESION_A, '¿Hay cancha el 2030-07-01 a las 21?');

    expect(respuesta.body.reserva).toBeUndefined();
    expect(respuesta.body.respuesta).toContain('Ese horario está ocupado');
    expect(respuesta.body.respuesta).toContain('Quedan libres');
    expect(respuesta.body.respuesta).toContain('Cancha 1 a las 16:00');
  });

  it('responde con el mensaje del esquema si la fecha está pasada', async () => {
    const respuesta = await enviar(
      await crearApp(),
      SESION_A,
      '¿Hay cancha el 2020-01-01 a las 21?',
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.reserva).toBeUndefined();
    expect(respuesta.body.respuesta).toBe('La fecha no puede ser pasada');
  });

  it('responde con el mensaje del esquema si la hora no es de atención', async () => {
    const respuesta = await enviar(await crearApp(), SESION_A, '¿Hay cancha mañana a las 9?');

    expect(respuesta.body.respuesta).toBe('Elegí un horario entre 16:00 y 23:00');
  });

  it('guía al usuario cuando el mensaje no trae datos suficientes', async () => {
    const respuesta = await enviar(await crearApp(), SESION_A, 'hola');

    expect(respuesta.body.reserva).toBeUndefined();
    expect(respuesta.body.respuesta).toContain('Soy el asistente de Fulbito');
    expect(respuesta.body.respuesta).toContain('necesito la fecha y el horario');
    expect(respuesta.body.respuesta).toContain('¿Hay cancha mañana a las 21?');
  });

  it('aisla las sesiones: una no ve la conversación de la otra', async () => {
    const app = await crearApp();

    await enviar(app, SESION_A, '¿Hay cancha el 2030-06-10 a las 21?');
    const enB = await enviar(app, SESION_B, 'sí');

    expect(enB.body.respuesta).toContain('Para reservar necesito');
    expect(enB.body.reserva).toBeUndefined();

    // La sesión A sigue en su paso: le pregunta por los datos de contacto.
    const enA = await enviar(app, SESION_A, 'sí');
    expect(enA.body.respuesta).toContain('nombre y teléfono');
  });
});

describe('POST /api/asistente/mensaje — pedidos encadenados', () => {
  it('permite cambiar de idea en la confirmación y volver a ofrecer', async () => {
    const app = await crearApp();

    await enviar(app, SESION_A, '¿Hay cancha el 2030-06-10 a las 21?');
    const cambio = await enviar(app, SESION_A, 'mejor el 2030-06-11 a las 18');

    expect(cambio.body.respuesta).toContain('2030-06-11 a las 18:00');
    expect(cambio.body.respuesta).toContain('Encontré lugar');

    const confirmacion = await enviar(app, SESION_A, 'sí');
    expect(confirmacion.body.respuesta).toContain('nombre y teléfono');
  });

  it('no pide de nuevo el contacto si la reserva anterior lo recordaba', async () => {
    const app = await crearApp();

    await enviar(app, SESION_A, '¿Hay cancha el 2030-06-10 a las 21?');
    await enviar(app, SESION_A, 'sí');
    await enviar(app, SESION_A, 'Ana Pérez 1199887766');

    // Pide otra reserva del mismo día y confirma: reutiliza el contacto.
    const otroPedido: AsistenteRespuesta = (
      await enviar(app, SESION_A, '¿Hay cancha el 2030-06-12 a las 17?')
    ).body;
    expect(otroPedido.respuesta).toContain('Encontré lugar');

    const confirmacion = await enviar(app, SESION_A, 'sí');
    expect(confirmacion.body.respuesta).toContain('Reserva confirmada');
    expect(confirmacion.body.reserva.nombreCliente).toBe('Ana Pérez');
  });
});
