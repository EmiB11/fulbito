import { type Cancha, type Reserva, HORARIOS, fechaDeHoy } from '@fulbito/shared';

/** Catálogo de canchas del complejo (datos semilla). */
export const CANCHAS: Cancha[] = [
  { id: 'cancha-1', nombre: 'Cancha 1', tipo: 'futbol5', precioPorHora: 15000, activa: true },
  { id: 'cancha-2', nombre: 'Cancha 2', tipo: 'futbol5', precioPorHora: 18000, activa: true },
  { id: 'cancha-3', nombre: 'Cancha 3', tipo: 'futbol7', precioPorHora: 22000, activa: true },
];

const NOMBRES = [
  'Juan Pérez',
  'María López',
  'Lucía Fernández',
  'Carlos Gómez',
  'Sofía Ríos',
  'Martín Díaz',
  'Ana Torres',
  'Diego Silva',
  'Paula Medina',
  'Rodrigo Sosa',
];

/** Fechas de las reservas semilla, en días respecto de hoy (pasadas y futuras). */
const OFFSETS_FECHA = [-7, -3, -1, 0, 1, 2, 3, 5];
const TURNOS_POR_FECHA = 5;

function sumarDias(fecha: string, dias: number): string {
  const partes = fecha.split('-').map(Number);
  const anio = partes[0] ?? 0;
  const mes = partes[1] ?? 1;
  const dia = partes[2] ?? 1;
  const resultado = new Date(anio, mes - 1, dia + dias);
  const mesTexto = String(resultado.getMonth() + 1).padStart(2, '0');
  const diaTexto = String(resultado.getDate()).padStart(2, '0');
  return `${resultado.getFullYear()}-${mesTexto}-${diaTexto}`;
}

function rotar<T>(lista: readonly T[], desplazamiento: number): T[] {
  const corte = desplazamiento % lista.length;
  return [...lista.slice(corte), ...lista.slice(0, corte)];
}

/**
 * Genera las reservas de demostración: 40 reservas (8 fechas × 5 turnos)
 * repartidas en las tres canchas, con estados y señas variados.
 *
 * Dentro de cada fecha los turnos no se pisan: las horas salen rotadas del
 * horario de atención y las canchas siguen el orden 1-2-3-1-2, así que cada
 * par cancha+hora es único entre las reservas confirmadas.
 */
export function generarReservasSemilla(): Reserva[] {
  const hoy = fechaDeHoy();
  const reservas: Reserva[] = [];
  let indice = 0;

  for (const [posicionFecha, offset] of OFFSETS_FECHA.entries()) {
    const fecha = sumarDias(hoy, offset);
    const horas = rotar(HORARIOS, posicionFecha).slice(0, TURNOS_POR_FECHA);
    const canchas = [...CANCHAS, ...CANCHAS].slice(0, TURNOS_POR_FECHA);

    for (const [turno, hora] of horas.entries()) {
      // seguro: `canchas` tiene exactamente TURNOS_POR_FECHA elementos,
      // igual que `horas`, y `turno` recorre ese rango.
      const cancha = canchas[turno]!;
      const estado = indice % 5 === 0 ? 'cancelada' : 'confirmada';
      const estadoSena = indice % 3 === 0 ? 'pagada' : 'pendiente';

      reservas.push({
        id: `semilla-${String(indice + 1).padStart(3, '0')}`,
        canchaId: cancha.id,
        fecha,
        horaInicio: hora,
        nombreCliente: NOMBRES[indice % NOMBRES.length]!,
        telefono: `1155${String(indice).padStart(6, '0')}`,
        estado,
        estadoSena,
        creadaEn: new Date(
          Date.parse(`${fecha}T12:00:00`) - (3 + (indice % 4)) * 86_400_000,
        ).toISOString(),
      });
      indice += 1;
    }
  }

  return reservas;
}
