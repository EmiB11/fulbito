import { ESTADOS_RESERVA, type ListadoReservas, type ReservaPatch } from '@fulbito/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { ErrorApiCliente, api } from '../api/cliente';
import { useCanchas } from '../hooks/useCanchas';
import estilos from './PaginaPanel.module.css';

const DEBOUNCE_MS = 300;

/**
 * Panel de reservas (puntos 4, 5 y 6 del núcleo, spec 9.3):
 *
 * - Filtros y página viven en la URL (`fecha`, `cancha`, `estado`, `q`,
 *   `pagina`): el enlace es compartible y atrás/adelante funcionan.
 * - La búsqueda por nombre tiene debounce de 300 ms; cada combinación de
 *   parámetros es una clave de consulta distinta y la petición se cancela
 *   con `AbortSignal`, así solo se muestra la respuesta de la última.
 * - Estados de carga, error con "Reintentar" y vacío con "Limpiar filtros".
 * - Acciones por fila con actualización optimista (punto 3): la fila cambia
 *   al instante; si el servidor falla se revierte y se avisa el motivo.
 */
export function PaginaPanel() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [avisoError, setAvisoError] = useState<string | null>(null);

  const fecha = searchParams.get('fecha') ?? '';
  const cancha = searchParams.get('cancha') ?? '';
  const estado = searchParams.get('estado') ?? '';
  const q = searchParams.get('q') ?? '';
  const pagina = Math.max(1, Number(searchParams.get('pagina') ?? '1') || 1);

  const [texto, setTexto] = useState(q);

  // La URL puede cambiar desde afuera (atrás/adelante o enlace compartido).
  useEffect(() => {
    setTexto(q);
  }, [q]);

  // Escritura con debounce: el historial no se llena con cada tecla y la
  // clave de consulta recién cambia cuando el usuario deja de escribir.
  useEffect(() => {
    if (texto === q) return;
    const timer = setTimeout(() => {
      const siguientes = new URLSearchParams(searchParams);
      if (texto) {
        siguientes.set('q', texto);
      } else {
        siguientes.delete('q');
      }
      siguientes.delete('pagina');
      setSearchParams(siguientes, { replace: true });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [texto, q, searchParams, setSearchParams]);

  /** Escribe parámetros en la URL. Al tocar un filtro, la página vuelve a 1. */
  function cambiarParametros(cambios: Record<string, string | null>): void {
    const siguientes = new URLSearchParams(searchParams);
    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor === null || valor === '') {
        siguientes.delete(clave);
      } else {
        siguientes.set(clave, valor);
      }
    }
    if (!('pagina' in cambios)) {
      siguientes.delete('pagina');
    }
    setSearchParams(siguientes);
  }

  function cambiarPagina(nueva: number): void {
    cambiarParametros({ pagina: nueva > 1 ? String(nueva) : null });
  }

  function limpiarFiltros(): void {
    setSearchParams(new URLSearchParams());
  }

  const canchas = useCanchas();

  // La URL usa "cancha"; la API espera "canchaId".
  const consulta = useMemo(() => {
    const parametros = new URLSearchParams();
    if (fecha) parametros.set('fecha', fecha);
    if (cancha) parametros.set('canchaId', cancha);
    if (estado) parametros.set('estado', estado);
    if (q) parametros.set('q', q);
    if (pagina > 1) parametros.set('pagina', String(pagina));
    return parametros.toString();
  }, [fecha, cancha, estado, q, pagina]);

  const listado = useQuery({
    // Clave por parámetros: cada búsqueda tiene su propia caché y la
    // respuesta vieja nunca pisa a la nueva (punto 5).
    queryKey: ['reservas', consulta],
    queryFn: ({ signal }) => api.reservas(consulta ? `?${consulta}` : '', signal),
  });

  /**
   * Actualización optimista (punto 3): la fila cambia al instante; si el
   * servidor falla, se revierte el caché y aparece un aviso con el motivo.
   * Al terminar (bien o mal) se revalida la lista contra el servidor.
   */
  const actualizar = useMutation({
    mutationFn: ({ id, cambios }: { id: string; cambios: ReservaPatch }) =>
      api.actualizarReserva(id, cambios),
    onMutate: async ({ id, cambios }) => {
      setAvisoError(null);
      // Se cancelan las consultas en vuelo para que no sobrescriban el cambio.
      await queryClient.cancelQueries({ queryKey: ['reservas'] });
      // Copia de seguridad del listado para poder volver atrás.
      const anteriores = queryClient.getQueriesData<ListadoReservas>({ queryKey: ['reservas'] });
      queryClient.setQueriesData<ListadoReservas>({ queryKey: ['reservas'] }, (anterior) =>
        anterior
          ? {
              ...anterior,
              items: anterior.items.map((reserva) =>
                reserva.id === id ? { ...reserva, ...cambios } : reserva,
              ),
            }
          : anterior,
      );
      return { anteriores };
    },
    onError: (error, _variables, contexto) => {
      // Reversión: vuelven los datos previos a la mutación.
      contexto?.anteriores.forEach(([clave, datos]) => {
        if (datos) queryClient.setQueryData(clave, datos);
      });
      setAvisoError(
        error instanceof ErrorApiCliente ? error.message : 'No pudimos actualizar la reserva',
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['reservas'] }),
  });

  /** Evita dobles clics mientras esa fila se está actualizando. */
  function ocupada(reservaId: string): boolean {
    return actualizar.isPending && actualizar.variables?.id === reservaId;
  }

  const hayFiltros = fecha !== '' || cancha !== '' || estado !== '' || q !== '';
  const totalPaginas = listado.data
    ? Math.max(1, Math.ceil(listado.data.total / listado.data.porPagina))
    : 1;

  return (
    <section aria-labelledby="titulo-panel" className={estilos.panel}>
      <h2 id="titulo-panel">Panel de reservas</h2>

      <div className={estilos.filtros}>
        <div className={estilos.campo}>
          <label htmlFor="filtro-fecha">Fecha</label>
          <input
            id="filtro-fecha"
            type="date"
            value={fecha}
            onChange={(evento) => cambiarParametros({ fecha: evento.target.value })}
          />
        </div>

        <div className={estilos.campo}>
          <label htmlFor="filtro-cancha">Cancha</label>
          <select
            id="filtro-cancha"
            value={cancha}
            onChange={(evento) => cambiarParametros({ cancha: evento.target.value })}
          >
            <option value="">Todas</option>
            {canchas.data?.map((canchaItem) => (
              <option key={canchaItem.id} value={canchaItem.id}>
                {canchaItem.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className={estilos.campo}>
          <label htmlFor="filtro-estado">Estado</label>
          <select
            id="filtro-estado"
            value={estado}
            onChange={(evento) => cambiarParametros({ estado: evento.target.value })}
          >
            <option value="">Todos</option>
            {ESTADOS_RESERVA.map((estadoItem) => (
              <option key={estadoItem} value={estadoItem}>
                {capitalizar(estadoItem)}s
              </option>
            ))}
          </select>
        </div>

        <div className={estilos.campo}>
          <label htmlFor="filtro-busqueda">Buscar por nombre</label>
          <input
            id="filtro-busqueda"
            type="search"
            value={texto}
            placeholder="Ej: Juan"
            onChange={(evento) => setTexto(evento.target.value)}
          />
        </div>

        {hayFiltros && (
          <button type="button" className={estilos.limpiar} onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        )}
      </div>

      {avisoError && (
        <p className="estado estado-error" role="alert">
          {avisoError}
        </p>
      )}

      {listado.isLoading && (
        <p className="estado" role="status">
          Cargando reservas…
        </p>
      )}

      {listado.isError && (
        <div className="estado estado-error" role="alert">
          <p>No pudimos cargar las reservas.</p>
          <button type="button" onClick={() => void listado.refetch()}>
            Reintentar
          </button>
        </div>
      )}

      {listado.data && listado.data.items.length === 0 && (
        <div className="estado">
          <p>No hay reservas con esos filtros</p>
          <button type="button" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        </div>
      )}

      {listado.data && listado.data.items.length > 0 && (
        <>
          <p aria-live="polite" className={estilos.resumen}>
            {listado.data.total} reserva{listado.data.total === 1 ? '' : 's'}
          </p>
          <div className={estilos.tablaContenedor}>
            <table className={estilos.tabla}>
              <caption className="visually-hidden">Listado de reservas</caption>
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Hora</th>
                  <th scope="col">Cancha</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Teléfono</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Seña</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {listado.data.items.map((reserva) => (
                  <tr key={reserva.id}>
                    <td>{reserva.fecha}</td>
                    <td>{reserva.horaInicio}</td>
                    <td>{nombreCancha(canchas.data, reserva.canchaId)}</td>
                    <td>{reserva.nombreCliente}</td>
                    <td>{reserva.telefono}</td>
                    <td>
                      <span
                        className={
                          reserva.estado === 'confirmada'
                            ? estilos.estadoConfirmada
                            : estilos.estadoCancelada
                        }
                      >
                        {capitalizar(reserva.estado)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          reserva.estadoSena === 'pagada'
                            ? estilos.senaPagada
                            : estilos.senaPendiente
                        }
                      >
                        {capitalizar(reserva.estadoSena)}
                      </span>
                    </td>
                    <td className={estilos.acciones}>
                      {reserva.estado === 'confirmada' && (
                        <button
                          type="button"
                          onClick={() =>
                            actualizar.mutate({
                              id: reserva.id,
                              cambios: { estado: 'cancelada' },
                            })
                          }
                          disabled={ocupada(reserva.id)}
                        >
                          Cancelar
                        </button>
                      )}
                      {reserva.estado === 'confirmada' && reserva.estadoSena === 'pendiente' && (
                        <button
                          type="button"
                          onClick={() =>
                            actualizar.mutate({
                              id: reserva.id,
                              cambios: { estadoSena: 'pagada' },
                            })
                          }
                          disabled={ocupada(reserva.id)}
                        >
                          Marcar seña pagada
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {listado.data && listado.data.items.length > 0 && (
        <nav aria-label="Paginación" className={estilos.paginacion}>
          <button type="button" onClick={() => cambiarPagina(pagina - 1)} disabled={pagina <= 1}>
            Anterior
          </button>
          <span aria-live="polite">
            Página {pagina} de {totalPaginas}
          </span>
          <button
            type="button"
            onClick={() => cambiarPagina(pagina + 1)}
            disabled={pagina >= totalPaginas}
          >
            Siguiente
          </button>
        </nav>
      )}
    </section>
  );
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function nombreCancha(
  canchas: readonly { id: string; nombre: string }[] | undefined,
  canchaId: string,
): string {
  return canchas?.find((cancha) => cancha.id === canchaId)?.nombre ?? canchaId;
}
