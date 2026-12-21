import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { FormularioReserva } from './componentes/FormularioReserva';
import { useCanchas } from './hooks/useCanchas';

const clienteQuery = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export function App() {
  return (
    <QueryClientProvider client={clienteQuery}>
      <Pagina />
    </QueryClientProvider>
  );
}

function Pagina() {
  const canchas = useCanchas();
  const [creadas, setCreadas] = useState(0);

  return (
    <>
      <a className="saltar-al-contenido" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <h1>Fulbito</h1>
        <p>Reservá tu cancha en dos minutos.</p>
      </header>
      <main id="contenido" className="contenido">
        {canchas.isLoading && (
          <p className="estado" role="status">
            Cargando canchas…
          </p>
        )}
        {canchas.isError && (
          <div className="estado estado-error" role="alert">
            <p>No pudimos cargar las canchas. Revisá que el servidor esté corriendo.</p>
            <button type="button" onClick={() => canchas.refetch()}>
              Reintentar
            </button>
          </div>
        )}
        {canchas.data && (
          <>
            <FormularioReserva
              canchas={canchas.data}
              onCreada={() => {
                // Al crear una reserva cambia la disponibilidad: pedimos de nuevo.
                void clienteQuery.invalidateQueries({ queryKey: ['disponibilidad'] });
                setCreadas((valor) => valor + 1);
              }}
            />
            <section className="catalogo">
              <h2>Canchas disponibles</h2>
              <ul>
                {canchas.data.map((cancha) => (
                  <li key={cancha.id}>
                    {cancha.nombre} — ${cancha.precioPorHora} por hora
                  </li>
                ))}
              </ul>
              <p className="estado">Reservas creadas en esta sesión: {creadas}</p>
            </section>
          </>
        )}
      </main>
      <footer className="pie">
        <p>Fulbito — MVP de reservas de canchas.</p>
      </footer>
    </>
  );
}
