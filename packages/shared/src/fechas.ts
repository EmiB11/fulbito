/** Devuelve la fecha de hoy en formato YYYY-MM-DD según el reloj local. */
export function fechaDeHoy(): string {
  const ahora = new Date();
  const anio = String(ahora.getFullYear()).padStart(4, '0');
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Suma días a una fecha YYYY-MM-DD (negativos para restar) y devuelve el mismo formato. */
export function sumarDias(fecha: string, dias: number): string {
  const partes = fecha.split('-').map(Number);
  const anio = partes[0];
  const mes = partes[1];
  const dia = partes[2];
  if (partes.length !== 3 || anio === undefined || mes === undefined || dia === undefined) {
    return fecha;
  }
  const resultado = new Date(anio, mes - 1, dia + dias);
  const anioResultado = String(resultado.getFullYear()).padStart(4, '0');
  const mesResultado = String(resultado.getMonth() + 1).padStart(2, '0');
  const diaResultado = String(resultado.getDate()).padStart(2, '0');
  return `${anioResultado}-${mesResultado}-${diaResultado}`;
}

/** Comprueba que un texto con forma YYYY-MM-DD sea una fecha real del calendario. */
export function esFechaReal(fecha: string): boolean {
  if (fecha.length !== 10) return false;
  const partes = fecha.split('-').map(Number);
  const anio = partes[0];
  const mes = partes[1];
  const dia = partes[2];
  if (partes.length !== 3 || anio === undefined || mes === undefined || dia === undefined) {
    return false;
  }
  const fechaObjeto = new Date(anio, mes - 1, dia);
  return (
    fechaObjeto.getFullYear() === anio &&
    fechaObjeto.getMonth() === mes - 1 &&
    fechaObjeto.getDate() === dia
  );
}
