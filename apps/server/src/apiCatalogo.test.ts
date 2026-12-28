import { fechaDeHoy } from '@fulbito/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { crearApp } from './app';
import { generarReservasSemilla } from './repository/semillas';

const reservaValida = {
  canchaId: 'cancha-1',
  fecha: '2030-06-10',
  horaInicio: '16:00',
  nombreCliente: 'Ana Torres',
  telefono: '1122334455',
};

describe('GET /api/canchas', () => {
  it('devuelve las tres canchas activas', async () => {
    const respuesta = await request(await crearApp()).get('/api/canchas');
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toHaveLength(3);
    expect(respuesta.body[0]).toEqual({
      id: 'cancha-1',
      nombre: 'Cancha 1',
      tipo: 'futbol5',
      precioPorHora: 15000,
      activa: true,
    });
  });
});

describe('GET /api/disponibilidad', () => {
  it('devuelve los ocho turnos con su estado real de ocupación', async () => {
    const fecha = fechaDeHoy();
    const respuesta = await request(await crearApp()).get(
      `/api/disponibilidad?fecha=${fecha}&canchaId=cancha-1`,
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.fecha).toBe(fecha);
    expect(respuesta.body.canchaId).toBe('cancha-1');
    expect(respuesta.body.horarios).toHaveLength(8);

    // El estado esperado se calcula desde los mismos datos semilla:
    // solo las reservas confirmadas ocupan turno.
    const ocupadas = generarReservasSemilla()
      .filter(
        (reserva) =>
          reserva.estado === 'confirmada' &&
          reserva.canchaId === 'cancha-1' &&
          reserva.fecha === fecha,
      )
      .map((reserva) => reserva.horaInicio);

    for (const horario of respuesta.body.horarios) {
      expect(horario.libre).toBe(!ocupadas.includes(horario.hora));
    }
  });

  it('marca como ocupado el turno recién reservado', async () => {
    const app = await crearApp();
    const fecha = fechaDeHoy();

    const creada = await request(app)
      .post('/api/reservas')
      .send({ ...reservaValida, fecha, horaInicio: '16:00' });
    expect(creada.status).toBe(201);

    const respuesta = await request(app).get(
      `/api/disponibilidad?fecha=${fecha}&canchaId=cancha-1`,
    );
    const horario = respuesta.body.horarios.find(
      (item: { hora: string; libre: boolean }) => item.hora === '16:00',
    );
    expect(horario.libre).toBe(false);
  });

  it('responde 404 si la cancha no existe', async () => {
    const respuesta = await request(await crearApp()).get(
      `/api/disponibilidad?fecha=${fechaDeHoy()}&canchaId=no-existe`,
    );
    expect(respuesta.status).toBe(404);
    expect(respuesta.body.codigo).toBe('CANCHA_NO_ENCONTRADA');
  });

  it('responde 400 con el mensaje del esquema si la fecha tiene mal formato', async () => {
    const respuesta = await request(await crearApp()).get(
      '/api/disponibilidad?fecha=ayer&canchaId=cancha-1',
    );
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.codigo).toBe('VALIDACION');
    expect(respuesta.body.errores).toEqual([
      { campo: 'fecha', mensaje: 'Ingresá una fecha válida' },
    ]);
  });

  it('responde 400 con el mensaje del esquema si falta la cancha', async () => {
    const respuesta = await request(await crearApp()).get('/api/disponibilidad?fecha=2030-06-10');
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errores).toEqual([{ campo: 'canchaId', mensaje: 'Elegí una cancha' }]);
  });
});

describe('respuestas fuera de lo esperado', () => {
  it('responde 404 ante una ruta de API inexistente', async () => {
    const respuesta = await request(await crearApp()).get('/api/alguna-cosa');
    expect(respuesta.status).toBe(404);
    expect(respuesta.body.codigo).toBe('RUTA_NO_ENCONTRADA');
  });

  it('respeta la latencia artificial configurada', async () => {
    const app = await crearApp({ latenciaMs: 80 });
    const inicio = Date.now();
    await request(app).get('/api/canchas');
    expect(Date.now() - inicio).toBeGreaterThanOrEqual(70);
  });
});
