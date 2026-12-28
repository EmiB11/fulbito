import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '@testing-library/react';
import { PaginaAsistente } from './PaginaAsistente';

function respuesta(datos: unknown, status = 200): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function pintar() {
  const cliente = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const router = createMemoryRouter([{ path: '/asistente', element: <PaginaAsistente /> }], {
    initialEntries: ['/asistente'],
  });
  render(
    <QueryClientProvider client={cliente}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function escribir(texto: string): Promise<void> {
  const usuario = userEvent.setup();
  await usuario.type(screen.getByLabelText('Mensaje para el asistente'), texto);
  await usuario.click(screen.getByRole('button', { name: 'Enviar' }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PaginaAsistente', () => {
  it('muestra el estado vacío con un ejemplo de mensaje', () => {
    pintar();

    expect(screen.getByRole('status')).toHaveTextContent('Todavía no hay mensajes');
    expect(screen.getByRole('status')).toHaveTextContent('¿Hay cancha mañana a las 21?');
  });

  it('deshabilita Enviar mientras el mensaje esté vacío', () => {
    pintar();

    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
  });

  it('muestra el bubble del usuario, la carga y después la respuesta', async () => {
    let responder: (respuesta: Response) => void = () => {};
    const pendiente = new Promise<Response>((resolver) => {
      responder = resolver;
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(() => pendiente),
    );
    pintar();

    await escribir('¿Hay cancha mañana a las 21?');

    // Bubble del usuario + estado de carga (el asistente "escribiendo").
    expect(screen.getByText('¿Hay cancha mañana a las 21?')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('escribiendo');
    expect(screen.getByLabelText('Mensaje para el asistente')).toHaveValue('');

    responder(respuesta({ sesionId: 'sesion', respuesta: 'Encontré lugar: Cancha 1 está libre.' }));

    expect(await screen.findByText(/Encontré lugar/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/escribiendo/)).not.toBeInTheDocument());
  });

  it('muestra el error con Reintentar y reenvía el mensaje', async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValueOnce(
        respuesta({ codigo: 'ERROR_INTERNO', mensaje: 'No se pudo enviar el mensaje' }, 500),
      )
      .mockResolvedValueOnce(
        respuesta({ sesionId: 'sesion', respuesta: 'Encontré lugar: todo bien.' }),
      );
    vi.stubGlobal('fetch', fetchFalso);
    pintar();

    await escribir('hola');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('No se pudo enviar el mensaje');
    expect(screen.getByText('hola')).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/Encontré lugar/)).toBeInTheDocument();
    expect(fetchFalso).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('permite enviar con Enter desde el teclado', async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValue(respuesta({ sesionId: 'sesion', respuesta: '¿En qué te ayudo?' }));
    vi.stubGlobal('fetch', fetchFalso);
    pintar();

    await userEvent.setup().type(screen.getByLabelText('Mensaje para el asistente'), 'sí{Enter}');

    expect(await screen.findByText(/¿En qué te ayudo?/)).toBeInTheDocument();
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });
});
