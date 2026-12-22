import { FormularioReserva } from '../componentes/FormularioReserva';
import { useCanchas } from '../hooks/useCanchas';

/** Pantalla `/reservas/nueva`: formulario de reserva + catálogo (spec 9.2). */
export function PaginaNuevaReserva() {
  const canchas = useCanchas();

  return (
    <>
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
          <FormularioReserva canchas={canchas.data} />
          <section className="catalogo">
            <h2>Canchas disponibles</h2>
            <ul>
              {canchas.data.map((cancha) => (
                <li key={cancha.id}>
                  {cancha.nombre} — ${cancha.precioPorHora} por hora
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
