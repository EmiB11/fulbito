import { zodResolver } from '@hookform/resolvers/zod';
import { reservaInputSchema, type Cancha, type ReservaInput } from '@fulbito/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { ErrorApiCliente, api } from '../api/cliente';
import estilos from './FormularioReserva.module.css';

type Props = {
  canchas: readonly Cancha[];
};

/** Orden en que se enfoca al fallar el envío (spec 9.2). */
const ORDEN_CAMPOS: (keyof ReservaInput)[] = [
  'canchaId',
  'fecha',
  'horaInicio',
  'nombreCliente',
  'telefono',
];

/**
 * Formulario de reserva (puntos 1, 2 y 6 del núcleo):
 * valida en el cliente con el MISMO esquema Zod que el servidor y muestra
 * los mismos mensajes; los turnos salen de la disponibilidad real.
 */
export function FormularioReserva({ canchas }: Props) {
  const queryClient = useQueryClient();
  const [avisoExito, setAvisoExito] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ReservaInput>({
    resolver: zodResolver(reservaInputSchema),
    defaultValues: { canchaId: '', fecha: '', horaInicio: '', nombreCliente: '', telefono: '' },
  });

  const fecha = watch('fecha');
  const canchaId = watch('canchaId');
  const listo = fecha !== '' && canchaId !== '';

  // Turnos reales de la cancha en la fecha elegida (se piden al cambiar).
  const disponibilidad = useQuery({
    queryKey: ['disponibilidad', fecha, canchaId],
    queryFn: ({ signal }) => api.disponibilidad(fecha, canchaId, signal),
    enabled: listo,
  });

  // Si el turno elegido pasa a estar ocupado, se marca el error para que no
  // se envíe una reserva que el servidor rechazaría con 409.
  const horaElegida = watch('horaInicio');
  useEffect(() => {
    if (!disponibilidad.data || horaElegida === '') return;
    const turno = disponibilidad.data.horarios.find((item) => item.hora === horaElegida);
    if (turno && !turno.libre) {
      setError('horaInicio', { message: 'Ese horario acaba de ocuparse, elegí otro' });
    }
  }, [disponibilidad.data, horaElegida, setError]);

  async function enviar(datos: ReservaInput): Promise<void> {
    setAvisoExito(null);
    setErrorServidor(null);
    try {
      await api.crearReserva(datos);
      // Cambió la disponibilidad de esa cancha y fecha: la pedimos de nuevo.
      void queryClient.invalidateQueries({ queryKey: ['disponibilidad'] });
      setAvisoExito(`¡Reserva confirmada para ${datos.fecha} a las ${datos.horaInicio}!`);
      reset();
    } catch (error) {
      if (error instanceof ErrorApiCliente && error.status === 409) {
        setError('horaInicio', { message: error.message });
        void queryClient.invalidateQueries({ queryKey: ['disponibilidad'] });
        return;
      }
      if (error instanceof ErrorApiCliente && error.errores.length > 0) {
        for (const problema of error.errores) {
          setError(problema.campo as keyof ReservaInput, { message: problema.mensaje });
        }
        return;
      }
      setErrorServidor(
        error instanceof ErrorApiCliente ? error.message : 'No pudimos guardar la reserva',
      );
    }
  }

  /** Al fallar la validación, el foco va al primer campo inválido (spec 9.2). */
  function alFallarEnvio(errores: FieldErrors<ReservaInput>): void {
    const primero = ORDEN_CAMPOS.find((campo) => errores[campo]);
    if (!primero) return;
    if (primero === 'horaInicio') {
      document.querySelector<HTMLInputElement>('input[name="horaInicio"]')?.focus();
      return;
    }
    document.getElementById(primero)?.focus();
  }

  const hoy = new Date().toISOString().slice(0, 10);
  const turnos = disponibilidad.data?.horarios ?? [];
  const sinHorarios =
    listo && disponibilidad.data !== undefined && turnos.every((turno) => !turno.libre);

  return (
    <form
      className={estilos.formulario}
      onSubmit={handleSubmit(enviar, alFallarEnvio)}
      noValidate
      aria-labelledby="titulo-formulario"
    >
      <h2 id="titulo-formulario">Reservá tu cancha</h2>

      {avisoExito && (
        <p className={estilos.exito} role="status">
          {avisoExito} <Link to="/reservas">Ver en el panel</Link>
        </p>
      )}
      {errorServidor && (
        <p className={estilos.errorServidor} role="alert">
          {errorServidor}
        </p>
      )}

      <div className={estilos.campo}>
        <label htmlFor="cancha">Cancha</label>
        <select
          id="cancha"
          aria-invalid={!!errors.canchaId}
          aria-describedby={errors.canchaId ? 'error-canchaId' : undefined}
          {...register('canchaId')}
        >
          <option value="">Elegí una cancha…</option>
          {canchas.map((cancha) => (
            <option key={cancha.id} value={cancha.id}>
              {cancha.nombre} — {formatearTipo(cancha.tipo)} (${cancha.precioPorHora}/hora)
            </option>
          ))}
        </select>
        {errors.canchaId && (
          <p id="error-canchaId" className={estilos.error} role="alert">
            {errors.canchaId.message}
          </p>
        )}
      </div>

      <div className={estilos.campo}>
        <label htmlFor="fecha">Fecha</label>
        <input
          type="date"
          id="fecha"
          min={hoy}
          aria-invalid={!!errors.fecha}
          aria-describedby={errors.fecha ? 'error-fecha' : undefined}
          {...register('fecha')}
        />
        {errors.fecha && (
          <p id="error-fecha" className={estilos.error} role="alert">
            {errors.fecha.message}
          </p>
        )}
      </div>

      <fieldset className={estilos.turnos}>
        <legend>Horario</legend>
        {!listo && <p className={estilos.pista}>Elegí cancha y fecha para ver los horarios.</p>}
        {listo && disponibilidad.isLoading && <p role="status">Cargando horarios…</p>}
        {listo && disponibilidad.isError && (
          <div role="alert">
            <p className={estilos.error}>No pudimos cargar los horarios.</p>
            <button type="button" onClick={() => void disponibilidad.refetch()}>
              Reintentar
            </button>
          </div>
        )}
        {sinHorarios && <p role="status">No hay horarios libres para esa fecha</p>}
        {listo && disponibilidad.data && !sinHorarios && (
          <div className={estilos.grillaTurnos}>
            {turnos.map((turno) => (
              <label
                key={turno.hora}
                className={`${estilos.turno} ${turno.libre ? '' : estilos.turnoOcupado}`}
              >
                <input
                  type="radio"
                  value={turno.hora}
                  disabled={!turno.libre}
                  aria-invalid={!!errors.horaInicio}
                  aria-describedby={errors.horaInicio ? 'error-horaInicio' : undefined}
                  {...register('horaInicio')}
                />
                <span>
                  {turno.hora}
                  {!turno.libre && <small> (ocupado)</small>}
                </span>
              </label>
            ))}
          </div>
        )}
        {errors.horaInicio && (
          <p id="error-horaInicio" className={estilos.error} role="alert">
            {errors.horaInicio.message}
          </p>
        )}
      </fieldset>

      <div className={estilos.campo}>
        <label htmlFor="nombreCliente">Nombre y apellido</label>
        <input
          type="text"
          id="nombreCliente"
          autoComplete="name"
          aria-invalid={!!errors.nombreCliente}
          aria-describedby={errors.nombreCliente ? 'error-nombreCliente' : undefined}
          {...register('nombreCliente')}
        />
        {errors.nombreCliente && (
          <p id="error-nombreCliente" className={estilos.error} role="alert">
            {errors.nombreCliente.message}
          </p>
        )}
      </div>

      <div className={estilos.campo}>
        <label htmlFor="telefono">Teléfono</label>
        <input
          type="tel"
          id="telefono"
          inputMode="numeric"
          autoComplete="tel"
          aria-invalid={!!errors.telefono}
          aria-describedby={errors.telefono ? 'error-telefono' : undefined}
          {...register('telefono')}
        />
        {errors.telefono && (
          <p id="error-telefono" className={estilos.error} role="alert">
            {errors.telefono.message}
          </p>
        )}
      </div>

      <button type="submit" className={estilos.boton} disabled={isSubmitting}>
        {isSubmitting ? 'Reservando…' : 'Reservar'}
      </button>

      <p className={estilos.nota}>
        La seña se abona en el lugar; al reservar queda confirmada con seña pendiente.
      </p>
    </form>
  );
}

function formatearTipo(tipo: Cancha['tipo']): string {
  return tipo === 'futbol5' ? 'Fútbol 5' : 'Fútbol 7';
}
