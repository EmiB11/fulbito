/**
 * Error con código de la API. El manejador de errores central lo traduce
 * a la respuesta `{ codigo, mensaje }` con el estado HTTP correspondiente.
 *
 * El servicio lo lanza sin saber nada de Express: las reglas de negocio
 * no dependen de la capa HTTP.
 */
export class ErrorApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}
