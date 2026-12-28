import { fechaDeHoy, reservaInputSchema } from '@fulbito/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { crearApp } from './app';

const reservaValida = {
  canchaId: 'cancha-1',
  fecha: '2030-06-10',
  horaInicio: '16:00',
  nombreCliente: 'Ana Torres',
  telefono: '1122334455',
};

describe('POST /api/reservas — validación compartida (punto 2)', () => {
  it('responde 400 con exactamente el mismo mensaje que define el esquema', async () => {
    const datosInvalidos = { ...reservaValida, telefono: 'abc' };

    const respuesta = await request(await crearApp())
      .post('/api/reservas')
      .send(datosInvalidos);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.codigo).toBe('VALIDACION');

    // El mensaje esperado sale del MISMO esquema que usa el formulario:
    const resultado = reservaInputSchema.safeParse(datosInvalidos);
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    const mensajeDelEsquema = resultado.error.issues.find(
      (issue) => issue.path[0] === 'telefono',
    )?.message;

    expect(respuesta.body.errores).toEqual([{ campo: 'telefono', mensaje: mensajeDelEsquema }]);
    expect(mensajeDelEsquema).toBe('Ingresá un teléfono válido (solo números)');
  });

  it('rechaza una fecha pasada con el mensaje del esquema', async () => {
    const respuesta = await request(await crearApp())
      .post('/api/reservas')
      .send({ ...reservaValida, fecha: '2020-01-01' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errores).toEqual([
      { campo: 'fecha', mensaje: 'La fecha no puede ser pasada' },
    ]);
  });

  it('rechaza una cancha vacía con el mensaje del esquema', async () => {
    const respuesta = await request(await crearApp())
      .post('/api/reservas')
      .send({ ...reservaValida, canchaId: '' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errores).toEqual([{ campo: 'canchaId', mensaje: 'Elegí una cancha' }]);
  });

  it('rechaza una cancha inexistente con error 404', async () => {
    const respuesta = await request(await crearApp())
      .post('/api/reservas')
      .send({ ...reservaValida, canchaId: 'cancha-x' });

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.codigo).toBe('CANCHA_NO_ENCONTRADA');
  });

  it('crea la reserva con estado confirmada y seña pendiente', async () => {
    const respuesta = await request(await crearApp())
      .post('/api/reservas')
      .send(reservaValida);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.id).toBeTruthy();
    expect(respuesta.body.estado).toBe('confirmada');
    expect(respuesta.body.estadoSena).toBe('pendiente');
    expect(respuesta.body.nombreCliente).toBe('Ana Torres');
  });
});

describe('POST /api/reservas — turno ocupado (409)', () => {
  it('responde 409 TURNO_OCUPADO si ya hay una reserva confirmada en ese turno', async () => {
    const app = await crearApp();
    await request(app).post('/api/reservas').send(reservaValida).expect(201);

    const respuesta = await request(app).post('/api/reservas').send(reservaValida);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('TURNO_OCUPADO');
    expect(respuesta.body.mensaje).toBe('Ese horario ya está reservado');
  });

  it('cancelar una reserva libera su turno', async () => {
    const app = await crearApp();
    const creada = await request(app).post('/api/reservas').send(reservaValida);
    expect(creada.status).toBe(201);

    const cancelada = await request(app)
      .patch(`/api/reservas/${creada.body.id}`)
      .send({ estado: 'cancelada' });
    expect(cancelada.status).toBe(200);

    const otra = await request(app).post('/api/reservas').send(reservaValida);
    expect(otra.status).toBe(201);
  });
});

describe('PATCH /api/reservas/:id', () => {
  it('actualiza el estado y la seña de una reserva', async () => {
    const app = await crearApp();
    const creada = await request(app).post('/api/reservas').send(reservaValida);

    const pagada = await request(app)
      .patch(`/api/reservas/${creada.body.id}`)
      .send({ estadoSena: 'pagada' });

    expect(pagada.status).toBe(200);
    expect(pagada.body.estadoSena).toBe('pagada');
    expect(pagada.body.estado).toBe('confirmada');
  });

  it('responde 404 RESERVA_NO_ENCONTRADA si el id no existe', async () => {
    const respuesta = await request(await crearApp())
      .patch('/api/reservas/no-existe')
      .send({ estado: 'cancelada' });

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.codigo).toBe('RESERVA_NO_ENCONTRADA');
  });

  it('responde 400 si el cuerpo no trae ningún campo', async () => {
    const respuesta = await request(await crearApp())
      .patch('/api/reservas/cualquiera')
      .send({});

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errores).toEqual([
      { campo: 'cuerpo', mensaje: 'Ingresá al menos un campo para actualizar' },
    ]);
  });

  it('responde 400 si el estado no existe', async () => {
    const respuesta = await request(await crearApp())
      .patch('/api/reservas/cualquiera')
      .send({ estado: 'borrada' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errores).toEqual([{ campo: 'estado', mensaje: 'Estado no válido' }]);
  });

  it('con SIMULAR_FALLO=true responde 500 y no guarda el cambio (punto 3)', async () => {
    const app = await crearApp({ simularFallo: true });
    const creada = await request(app).post('/api/reservas').send(reservaValida);
    expect(creada.status).toBe(201);

    const respuesta = await request(app)
      .patch(`/api/reservas/${creada.body.id}`)
      .send({ estadoSena: 'pagada' });

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.codigo).toBe('ERROR_INTERNO');

    // La reserva queda como estaba: el cambio no se guardó.
    const listado = await request(app).get(`/api/reservas?fecha=${reservaValida.fecha}`);
    expect(listado.body.items[0].estadoSena).toBe('pendiente');
  });
});

describe('GET /api/reservas — filtros, búsqueda y paginación (puntos 4 y 5)', () => {
  it('devuelve la primera página de 10 con el total completo', async () => {
    const respuesta = await request(await crearApp()).get('/api/reservas');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.total).toBe(40);
    expect(respuesta.body.items).toHaveLength(10);
    expect(respuesta.body.pagina).toBe(1);
    expect(respuesta.body.porPagina).toBe(10);
  });

  it('pagina sin repetir registros entre páginas', async () => {
    const app = await crearApp();
    const primera = await request(app).get('/api/reservas?pagina=1');
    const segunda = await request(app).get('/api/reservas?pagina=2');

    expect(segunda.body.items).toHaveLength(10);
    expect(segunda.body.pagina).toBe(2);
    const idsPrimera = new Set(primera.body.items.map((reserva: { id: string }) => reserva.id));
    expect(segunda.body.items.every((reserva: { id: string }) => !idsPrimera.has(reserva.id))).toBe(
      true,
    );
  });

  it('filtra por fecha, cancha y estado', async () => {
    const app = await crearApp();

    const porFecha = await request(app).get(`/api/reservas?fecha=${fechaDeHoy()}`);
    expect(porFecha.body.total).toBe(5);
    expect(
      porFecha.body.items.every((reserva: { fecha: string }) => reserva.fecha === fechaDeHoy()),
    ).toBe(true);

    const porCancha = await request(app).get('/api/reservas?canchaId=cancha-3');
    expect(porCancha.body.total).toBe(8);

    const porEstado = await request(app).get('/api/reservas?estado=cancelada');
    expect(porEstado.body.total).toBe(8);
    expect(
      porEstado.body.items.every((reserva: { estado: string }) => reserva.estado === 'cancelada'),
    ).toBe(true);
  });

  it('busca por nombre del cliente sin distinguir mayúsculas', async () => {
    const app = await crearApp();

    const mayusculas = await request(app).get('/api/reservas?q=ANA');
    const minusculas = await request(app).get('/api/reservas?q=ana');
    expect(mayusculas.body.total).toBe(4);
    expect(minusculas.body.total).toBe(4);
    expect(
      mayusculas.body.items.every((reserva: { nombreCliente: string }) =>
        reserva.nombreCliente.toLowerCase().includes('ana'),
      ),
    ).toBe(true);

    const sinCoincidencias = await request(app).get('/api/reservas?q=zzzzz');
    expect(sinCoincidencias.body.total).toBe(0);
    expect(sinCoincidencias.body.items).toHaveLength(0);
  });

  it('responde 400 si un parámetro de consulta no es válido', async () => {
    const respuesta = await request(await crearApp()).get('/api/reservas?pagina=abc');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.codigo).toBe('VALIDACION');
    expect(respuesta.body.errores).toEqual([
      { campo: 'pagina', mensaje: 'La página debe ser un número mayor a 0' },
    ]);
  });
});
