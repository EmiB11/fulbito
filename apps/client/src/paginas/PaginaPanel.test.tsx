import type { Cancha, Reserva } from '@fulbito/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PaginaPanel } from './PaginaPanel';

const canchas: Cancha[] = [
  { id: 'cancha-1', nombre: 'Cancha 1', tipo: 'futbol5', precioPorHora: 15000, activa: true },
  { id: 'cancha-2', nombre: 'Cancha 2', tipo: 'futbol7', precioPorHora: 22000, activa: true },
];

function respuesta(datos: unknown): Response {
  return new Response(JSON.stringify(datos), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function reservaDe(prueba: Partial<Reserva> & { id: string; nombreCliente: string }): Reserva {
  return {
    canchaId: 'cancha-1',
    fecha: '2030-06-10',
    horaInicio: '16:00',
    telefono: '1122334455',
    estado: 'confirmada',
    estadoSena: 'pendiente',
    creadaEn: '2030-06-01T12:00:00.000Z',
    ...prueba,
  };
}

function listado(items: Reserva[], total = items.length) {
  return { items, total, pagina: 1, porPagina: 10 };
}

type ManejadorReservas = (url: string, init?: RequestInit) => Response | Promise<Response>;

/** Reemplaza el fetch global: `/api/canchas` responde siempre y `/api/reservas` usa el manejador. */
function instalarFetch(reservas: ManejadorReservas) {
  const mock = vi.fn((entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    if (url.includes('/api/canchas')) {
      return respuesta(canchas);
    }
    return reservas(url, init);
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

function pintar(entrada = '/reservas') {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/reservas', element: <PaginaPanel /> }], {
    initialEntries: [entrada],
  });
  render(
    <QueryClientProvider client={cliente}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const listadoOk = (): Response =>
  respuesta(listado([reservaDe({ id: 'r1', nombreCliente: 'Ana Torres' })], 40));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PaginaPanel — filtros y página en la URL (punto 4)', () => {
  it('refleja en la vista los filtros y la página de la URL', async () => {
    const mock = instalarFetch(() => Promise.resolve(listadoOk()));

    pintar('/reservas?fecha=2030-06-10&cancha=cancha-2&estado=confirmada&pagina=2');

    expect(await screen.findByText('Página 2 de 4')).toBeInTheDocument();

    expect(screen.getByLabelText('Fecha')).toHaveValue('2030-06-10');
    await waitFor(() => expect(screen.getByLabelText('Cancha')).toHaveValue('cancha-2'));
    expect(screen.getByLabelText('Estado')).toHaveValue('confirmada');

    const urlReservas = mock.mock.calls
      .map(([ruta]) => String(ruta))
      .find((ruta) => ruta.includes('/api/reservas'));
    expect(urlReservas).toContain('fecha=2030-06-10');
    expect(urlReservas).toContain('canchaId=cancha-2');
    expect(urlReservas).toContain('estado=confirmada');
    expect(urlReservas).toContain('pagina=2');
  });

  it('al cambiar un filtro se actualiza la URL y la página vuelve a 1', async () => {
    const usuario = userEvent.setup();
    instalarFetch(() => Promise.resolve(listadoOk()));

    const router = pintar('/reservas?pagina=3');
    await screen.findByText('Página 3 de 4');

    await usuario.selectOptions(screen.getByLabelText('Estado'), 'confirmada');

    await waitFor(() => expect(router.state.location.search).toBe('?estado=confirmada'));
    expect(await screen.findByText('Página 1 de 4')).toBeInTheDocument();
    expect(screen.getByLabelText('Estado')).toHaveValue('confirmada');
  });

  it('el botón atrás del navegador vuelve al estado anterior de los filtros', async () => {
    instalarFetch(() => Promise.resolve(listadoOk()));

    const router = pintar('/reservas');
    await screen.findByText('40 reservas');

    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2030-06-10' } });
    await waitFor(() => expect(router.state.location.search).toContain('fecha=2030-06-10'));

    await router.navigate(-1);

    await waitFor(() => expect(router.state.location.search).toBe(''));
    await waitFor(() => expect(screen.getByLabelText('Fecha')).toHaveValue(''));
  });

  it('la paginación escribe la página en la URL y ofrece botones accesibles', async () => {
    const usuario = userEvent.setup();
    instalarFetch(() => Promise.resolve(listadoOk()));

    const router = pintar('/reservas');
    await screen.findByText('Página 1 de 4');

    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => expect(router.state.location.search).toContain('pagina=2'));
    expect(await screen.findByText('Página 2 de 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeEnabled();
  });
});

describe('PaginaPanel — descarte de respuestas viejas (punto 5)', () => {
  it('solo se muestra el resultado de la última búsqueda', async () => {
    const usuario = userEvent.setup();
    const pendientes: { url: string; completar: (datos: unknown) => void }[] = [];

    const mock = instalarFetch((url) => {
      if (!url.includes('q=')) {
        // La carga inicial responde al instante.
        return Promise.resolve(
          respuesta(listado([reservaDe({ id: 'inicial', nombreCliente: 'Cliente Inicial' })])),
        );
      }
      // Cada búsqueda queda pendiente hasta que el test la resuelva.
      return new Promise<Response>((completar) => {
        pendientes.push({ url, completar: (datos) => completar(respuesta(datos)) });
      });
    });

    pintar('/reservas');
    await screen.findByText('Cliente Inicial');

    await usuario.type(screen.getByLabelText('Buscar por nombre'), 'l');
    await waitFor(() => expect(pendientes).toHaveLength(1), { timeout: 3000 });

    await usuario.type(screen.getByLabelText('Buscar por nombre'), 'u');
    await waitFor(() => expect(pendientes).toHaveLength(2), { timeout: 3000 });

    const primera = pendientes[0];
    const segunda = pendientes[1];
    if (!primera || !segunda) throw new Error('Se esperaban dos búsquedas pendientes');

    expect(primera.url).toContain('q=l');
    expect(segunda.url).toContain('q=lu');
    // Cada petición viaja con su AbortSignal para poder cancelarse.
    expect(mock.mock.calls.at(-1)?.[1]?.signal).toBeInstanceOf(AbortSignal);

    // La última búsqueda responde primero…
    segunda.completar(listado([reservaDe({ id: 'nuevo', nombreCliente: 'Cliente Nuevo' })]));
    expect(await screen.findByText('Cliente Nuevo')).toBeInTheDocument();

    // …y la vieja llega tarde: no debe pisar lo que se está viendo.
    primera.completar(listado([reservaDe({ id: 'viejo', nombreCliente: 'Cliente Viejo' })]));
    await new Promise((resolver) => setTimeout(resolver, 100));

    expect(screen.getByText('Cliente Nuevo')).toBeInTheDocument();
    expect(screen.queryByText('Cliente Viejo')).toBeNull();
  });
});

describe('PaginaPanel — estados de la vista (punto 6)', () => {
  it('muestra estado de carga mientras pide el listado', async () => {
    instalarFetch(() => new Promise<Response>(() => undefined));

    pintar('/reservas');

    const aviso = await screen.findByText('Cargando reservas…');
    expect(aviso).toHaveAttribute('role', 'status');
  });

  it('muestra error con botón Reintentar y se recupera', async () => {
    const usuario = userEvent.setup();
    let intentos = 0;
    instalarFetch(() => {
      intentos += 1;
      if (intentos === 1) return Promise.reject(new Error('red caída'));
      return Promise.resolve(listadoOk());
    });

    pintar('/reservas');

    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('No pudimos cargar las reservas.');

    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Ana Torres')).toBeInTheDocument();
  });

  it('muestra el vacío con Limpiar filtros que limpia la URL', async () => {
    const usuario = userEvent.setup();
    instalarFetch(() => Promise.resolve(respuesta(listado([]))));

    const router = pintar('/reservas?fecha=2030-06-10');

    const aviso = await screen.findByText('No hay reservas con esos filtros');
    const contenedor = aviso.closest('div');
    expect(contenedor).not.toBeNull();
    if (!contenedor) return;

    await usuario.click(within(contenedor).getByRole('button', { name: 'Limpiar filtros' }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
    await waitFor(() => expect(screen.getByLabelText('Fecha')).toHaveValue(''));
  });
});

describe('PaginaPanel — etiquetas accesibles (punto 7)', () => {
  it('todos los filtros tienen etiqueta asociada', async () => {
    instalarFetch(() => Promise.resolve(listadoOk()));

    pintar('/reservas');
    await screen.findByText('40 reservas');

    expect(screen.getByLabelText('Fecha')).toBeInTheDocument();
    expect(screen.getByLabelText('Cancha')).toBeInTheDocument();
    expect(screen.getByLabelText('Estado')).toBeInTheDocument();
    expect(screen.getByLabelText('Buscar por nombre')).toBeInTheDocument();
  });
});

describe('PaginaPanel — actualización optimista con reversión (punto 3)', () => {
  /** Cuerpo idéntico al que devuelve el servidor con SIMULAR_FALLO=true. */
  const respuestaFallo = (): Response =>
    new Response(
      JSON.stringify({
        codigo: 'ERROR_INTERNO',
        mensaje: 'No se pudo guardar el cambio. Probá de nuevo.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );

  it('la fila cambia al instante y, si el servidor falla, se revierte con el aviso', async () => {
    const usuario = userEvent.setup();
    const patchesPendientes: ((respuesta: Response) => void)[] = [];

    const mock = instalarFetch((_url, init) => {
      if (init?.method === 'PATCH') {
        // El PATCH queda en pausa: el test decide cuándo y cómo responde.
        return new Promise<Response>((completar) => {
          patchesPendientes.push(completar);
        });
      }
      return Promise.resolve(
        respuesta(listado([reservaDe({ id: 'r1', nombreCliente: 'Ana Torres' })])),
      );
    });

    pintar('/reservas');
    await screen.findByText('Ana Torres');

    const fila = screen.getByText('Ana Torres').closest('tr');
    if (!fila) throw new Error('Se esperaba una fila para Ana Torres');

    await usuario.click(within(fila).getByRole('button', { name: 'Cancelar' }));

    // Optimismo: el PATCH sigue pendiente, así que "Cancelada" solo puede
    // venir del cambio optimista en caché.
    await waitFor(() => expect(within(fila).getByText('Cancelada')).toBeInTheDocument());
    expect(within(fila).queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(mock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true);

    // El servidor responde 500 (como con SIMULAR_FALLO=true).
    patchesPendientes[0]?.(respuestaFallo());

    // Aviso con el motivo del fallo.
    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('No se pudo guardar el cambio. Probá de nuevo.');

    // Reversión: la fila vuelve al estado anterior.
    await waitFor(() => expect(within(fila).getByText('Confirmada')).toBeInTheDocument());
    expect(within(fila).queryByText('Cancelada')).toBeNull();
  });

  it('marca la seña como pagada al instante y revalida la lista al terminar', async () => {
    const usuario = userEvent.setup();
    const patchesPendientes: ((respuesta: Response) => void)[] = [];
    let pedidosListado = 0;

    instalarFetch((_url, init) => {
      if (init?.method === 'PATCH') {
        return new Promise<Response>((completar) => {
          patchesPendientes.push(completar);
        });
      }
      pedidosListado += 1;
      // Tras el PATCH exitoso, el servidor ya devuelve la seña pagada.
      const estadoSena = pedidosListado > 1 ? 'pagada' : 'pendiente';
      return Promise.resolve(
        respuesta(listado([reservaDe({ id: 'r1', nombreCliente: 'Ana Torres', estadoSena })])),
      );
    });

    pintar('/reservas');
    await screen.findByText('Ana Torres');

    const fila = screen.getByText('Ana Torres').closest('tr');
    if (!fila) throw new Error('Se esperaba una fila para Ana Torres');

    await usuario.click(within(fila).getByRole('button', { name: 'Marcar seña pagada' }));

    // Cambio optimista mientras el servidor no respondió.
    await waitFor(() => expect(within(fila).getByText('Pagada')).toBeInTheDocument());

    // Éxito: la seña queda pagada y la lista se revalida contra el servidor.
    patchesPendientes[0]?.(
      new Response(
        JSON.stringify(reservaDe({ id: 'r1', nombreCliente: 'Ana Torres', estadoSena: 'pagada' })),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await waitFor(() => expect(pedidosListado).toBeGreaterThanOrEqual(2));
    await waitFor(() => expect(within(fila).getByText('Pagada')).toBeInTheDocument());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
