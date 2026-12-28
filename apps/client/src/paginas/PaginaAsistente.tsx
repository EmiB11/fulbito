import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { ErrorApiCliente, api } from '../api/cliente';
import estilos from './PaginaAsistente.module.css';

/** Un bubble de la conversación. */
type MensajeChat = {
  id: number;
  autor: 'yo' | 'asistente';
  texto: string;
};

/**
 * Asistente por chat (fase 8, spec 13): pantalla estilo WhatsApp.
 *
 * - Cada envío es `POST /api/asistente/mensaje` con `{ sesionId, mensaje }`;
 *   el `sesionId` se genera una vez por visita y la conversación vive en el
 *   servidor (por sesión) y en este estado local (los bubbles).
 * - Estados de carga ("escribiendo…"), error con "Reintentar" y vacío
 *   (sin mensajes todavía) también acá.
 * - La disponibilidad no la decide el chat: la responde el servidor con el
 *   mismo servicio que usa el formulario de reserva.
 */
export function PaginaAsistente() {
  const [sesionId] = useState(() => crypto.randomUUID());
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [entrada, setEntrada] = useState('');
  const siguienteId = useRef(0);
  const listaRef = useRef<HTMLOListElement>(null);

  const envio = useMutation({
    mutationFn: (texto: string) => api.asistenteMensaje({ sesionId, mensaje: texto }),
    onSuccess: (respuesta) => agregar('asistente', respuesta.respuesta),
  });

  /** Agrega un bubble al final de la conversación. */
  function agregar(autor: MensajeChat['autor'], texto: string): void {
    setMensajes((anteriores) => [...anteriores, { id: siguienteId.current++, autor, texto }]);
  }

  function enviarMensaje(evento: FormEvent<HTMLFormElement>): void {
    evento.preventDefault();
    const texto = entrada.trim();
    if (texto === '' || envio.isPending) return;
    setEntrada('');
    agregar('yo', texto);
    envio.mutate(texto);
  }

  /** Reenvía el último mensaje del usuario si la petición falló. */
  function reintentar(): void {
    const ultimo = [...mensajes].reverse().find((mensaje) => mensaje.autor === 'yo');
    if (ultimo) envio.mutate(ultimo.texto);
  }

  // El chat se queda abajo, como cualquier mensajería.
  useEffect(() => {
    const lista = listaRef.current;
    if (lista) lista.scrollTop = lista.scrollHeight;
  }, [mensajes, envio.isPending]);

  const sinMensajes = mensajes.length === 0;
  const mensajeDeError =
    envio.error instanceof ErrorApiCliente
      ? envio.error.message
      : 'No pudimos enviar el mensaje. Probá de nuevo.';

  return (
    <section aria-labelledby="titulo-asistente" className={estilos.chat}>
      <header className={estilos.cabeceraChat}>
        <h2 id="titulo-asistente">Asistente de reservas</h2>
        <p>Escribí como por WhatsApp: te ofrece turnos libres y reserva por vos.</p>
      </header>

      {sinMensajes && (
        <p className={`estado ${estilos.vacio}`} role="status">
          Todavía no hay mensajes. Escribí, por ejemplo: «¿Hay cancha mañana a las 21?»
        </p>
      )}

      {!sinMensajes && (
        <ol
          ref={listaRef}
          className={estilos.mensajes}
          aria-label="Conversación con el asistente"
          aria-live="polite"
        >
          {mensajes.map((mensaje) => (
            <li
              key={mensaje.id}
              className={mensaje.autor === 'yo' ? estilos.mio : estilos.asistente}
            >
              <span className={estilos.autor}>{mensaje.autor === 'yo' ? 'Vos' : 'Asistente'}</span>
              {mensaje.texto}
            </li>
          ))}
          {envio.isPending && (
            <li className={`${estilos.asistente} ${estilos.escribiendo}`} role="status">
              El asistente está escribiendo…
            </li>
          )}
        </ol>
      )}

      {envio.isError && (
        <div className="estado estado-error" role="alert">
          <p>{mensajeDeError}</p>
          <button type="button" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      )}

      <form className={estilos.formulario} onSubmit={enviarMensaje}>
        <label htmlFor="mensaje-asistente" className="visually-hidden">
          Mensaje para el asistente
        </label>
        <input
          id="mensaje-asistente"
          type="text"
          value={entrada}
          placeholder="Escribí tu mensaje…"
          autoComplete="off"
          onChange={(evento) => setEntrada(evento.target.value)}
        />
        <button type="submit" disabled={entrada.trim() === '' || envio.isPending}>
          Enviar
        </button>
      </form>
    </section>
  );
}
