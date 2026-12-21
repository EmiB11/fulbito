import { zodResolver } from '@hookform/resolvers/zod';
import {
  HORARIOS,
  reservaInputSchema,
  type Cancha,
  type Disponibilidad,
  type ReservaInput,
} from '@fulbito/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { ErrorApiCliente, api } from '../api/cliente';
import estilos from './FormularioReserva.module.css';

type Props = {
  canchas: readonly Cancha[];
  onCreada: () => void;
};

/**
 * Formulario de reserva (puntos 1, 2 y 6 del núcleo):
 * valida en el cliente con el MISMO esquema Zod que el servidor y muestra
 * los mismos mensajes; los turnos ocupados salen de la disponibilidad real.
 */
export function FormularioReserva({ canchas, onCreada }: Props) {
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

  // Turnos reales de la cancha en la fecha elegida (se refresca al cambiar).
  const disponibilidad = useQuery<Disponibilidad>({
    queryKey: ['disponibilidad', fecha, canchaId],
    queryFn: () => api.disponibilidad(fecha, canchaId),
    enabled: fecha !== '' && canchaId !== '',
  });

  // Si el turno elegido pasa a estar ocupado, lo limpiamos para que no se
  // pueda enviar una reserva que el servidor rechazaría con 409.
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
      setAvisoExito(`¡Reserva confirmada para ${datos.fecha} a las ${datos.horaInicio}!`);
      reset();
      onCreada();
    } catch (error) {
      if (error instanceof ErrorApiCliente && error.status === 409) {
        setError('horaInicio', { message: error.message });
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

  const hoy = new Date().toISOString().slice(0, 10);
  const turnos = disponibilidad.data?.horarios ?? HORARIOS.map((hora) => ({ hora, libre: true }));

  return (
    <form
      className={estilos.formulario}
      onSubmit={handleSubmit(enviar)}
      noValidate
      aria-labelledby="titulo-formulario"
    >
      <h2 id="titulo-formulario">Reservá tu cancha</h2>

      {avisoExito && (
        <p className={estilos.exito} role="status">
          {avisoExito}
        </p>
      )}
      {errorServidor && (
        <p className={estilos.errorServidor} role="alert">
          {errorServidor}
        </p>
      )}

      <div className={estilos.campo}>
        <label htmlFor="cancha">Cancha</label>
        <select id="cancha" aria-invalid={!!errors.canchaId} {...register('canchaId')}>
          <option value="">Elegí una cancha…</option>
          {canchas.map((cancha) => (
            <option key={cancha.id} value={cancha.id}>
              {cancha.nombre} — {formatearTipo(cancha.tipo)} (${cancha.precioPorHora}/hora)
            </option>
          ))}
        </select>
        {errors.canchaId && (
          <p className={estilos.error} role="alert">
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
          {...register('fecha')}
        />
        {errors.fecha && (
          <p className={estilos.error} role="alert">
            {errors.fecha.message}
          </p>
        )}
      </div>

      <fieldset className={estilos.turnos}>
        <legend>Horario</legend>
        {disponibilidad.isLoading && <p aria-live="polite">Cargando horarios…</p>}
        {disponibilidad.isError && (
          <p className={estilos.error} role="alert">
            No pudimos cargar los horarios. Probá de nuevo.
          </p>
        )}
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
                {...register('horaInicio')}
              />
              <span>
                {turno.hora}
                {!turno.libre && <small> (ocupado)</small>}
              </span>
            </label>
          ))}
        </div>
        {errors.horaInicio && (
          <p className={estilos.error} role="alert">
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
          {...register('nombreCliente')}
        />
        {errors.nombreCliente && (
          <p className={estilos.error} role="alert">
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
          {...register('telefono')}
        />
        {errors.telefono && (
          <p className={estilos.error} role="alert">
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
