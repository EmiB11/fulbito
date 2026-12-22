import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FormularioReserva } from './FormularioReserva';

const canchas = [
  {
    id: 'cancha-1',
    nombre: 'Cancha 1',
    tipo: 'futbol5' as const,
    precioPorHora: 15000,
    activa: true,
  },
];

function pintar(): void {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={['/reservas/nueva']}>
      <QueryClientProvider client={cliente}>
        <FormularioReserva canchas={canchas} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function responderDisponibilidad(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: RequestInfo | URL) => {
      const ruta = String(entrada);
      if (ruta.includes('/api/disponibilidad')) {
        return new Response(
          JSON.stringify({
            fecha: '2030-06-10',
            canchaId: 'cancha-1',
            horarios: [
              { hora: '16:00', libre: true },
              { hora: '17:00', libre: false },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
}

beforeEach(() => {
  responderDisponibilidad();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function elegirFechaYCancha(usuario: ReturnType<typeof userEvent.setup>): Promise<void> {
  // El form tiene aria-labelledby con "cancha" en el texto: se busca por rol.
  await usuario.selectOptions(screen.getByRole('combobox', { name: /cancha/i }), 'cancha-1');
  await usuario.type(screen.getByLabelText('Fecha'), '2030-06-10');
}

describe('FormularioReserva — validación con el esquema compartido (punto 2)', () => {
  it('muestra exactamente el mensaje del esquema ante un teléfono inválido', async () => {
    const usuario = userEvent.setup();
    pintar();
    await elegirFechaYCancha(usuario);

    await usuario.click(await screen.findByRole('radio', { name: /16:00/ }));
    await usuario.type(screen.getByLabelText('Nombre y apellido'), 'Ana Torres');
    await usuario.type(screen.getByLabelText('Teléfono'), 'abc');
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    expect(
      await screen.findByText('Ingresá un teléfono válido (solo números)'),
    ).toBeInTheDocument();
  });

  it('muestra el mensaje de fecha pasada definido en el esquema', async () => {
    const usuario = userEvent.setup();
    pintar();
    await usuario.selectOptions(screen.getByRole('combobox', { name: /cancha/i }), 'cancha-1');
    await usuario.type(screen.getByLabelText('Fecha'), '2020-01-01');
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    expect(await screen.findByText('La fecha no puede ser pasada')).toBeInTheDocument();
  });

  it('pide elegir cancha cuando el campo está vacío', async () => {
    const usuario = userEvent.setup();
    pintar();
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    expect(await screen.findByText('Elegí una cancha')).toBeInTheDocument();
  });

  it('enlaza el error al campo con aria-describedby y aria-invalid (spec 9.2)', async () => {
    const usuario = userEvent.setup();
    pintar();
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    const campo = await screen.findByLabelText('Nombre y apellido');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo).toHaveAttribute('aria-describedby', 'error-nombreCliente');
    expect(document.getElementById('error-nombreCliente')).toBeInTheDocument();
  });

  it('no envía nada al servidor si la validación falla', async () => {
    const usuario = userEvent.setup();
    pintar();
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    await screen.findByText('Elegí una cancha');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('al fallar el envío, el foco va al primer campo inválido (spec 9.2)', async () => {
    const usuario = userEvent.setup();
    pintar();
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    const cancha = await screen.findByRole('combobox', { name: /cancha/i });
    await waitFor(() => expect(cancha).toHaveFocus());
  });
});

describe('FormularioReserva — turnos', () => {
  it('muestra un aviso hasta elegir cancha y fecha', () => {
    pintar();
    expect(screen.getByText(/elegí cancha y fecha para ver los horarios/i)).toBeInTheDocument();
  });

  it('muestra los turnos ocupados deshabilitados', async () => {
    const usuario = userEvent.setup();
    pintar();
    await elegirFechaYCancha(usuario);

    const ocupado = await screen.findByRole('radio', { name: /17:00/ });
    expect(ocupado).toBeDisabled();
    expect(screen.getByRole('radio', { name: /16:00/ })).toBeEnabled();
  });

  it('crea la reserva, avisa con role=status y enlaza al panel', async () => {
    const usuario = userEvent.setup();
    pintar();
    await elegirFechaYCancha(usuario);

    await usuario.click(await screen.findByRole('radio', { name: /16:00/ }));
    await usuario.type(screen.getByLabelText('Nombre y apellido'), 'Ana Torres');
    await usuario.type(screen.getByLabelText('Teléfono'), '1122334455');
    await usuario.click(screen.getByRole('button', { name: /reservar/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('¡Reserva confirmada');
    expect(screen.getByRole('link', { name: /ver en el panel/i })).toHaveAttribute(
      'href',
      '/reservas',
    );
  });
});
