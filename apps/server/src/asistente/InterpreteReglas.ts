import { sumarDias, type TipoCancha } from '@fulbito/shared';

import type { ContextoInterpretacion, Interprete, Lectura } from './Interprete';

// Fechas en texto libre. "Pasado mañana" se revisa antes que "mañana".
const RE_PASADO_MANANA = /\bpasado\s+ma[nñ]ana\b/i;
const RE_MANANA = /\bma[nñ]ana\b/i;
const RE_HOY = /\bhoy\b/i;
const RE_FECHA_ISO = /\b(\d{4}-\d{2}-\d{2})\b/;

// Horas: primero con contexto ("a las 21"), después con formato ("21:00",
// "21hs") y en último lugar un número suelto de 16 a 23.
const RE_HORA_CONTEXTO = /\b(?:a\s+las?|al|las)\s+(\d{1,2})(?::(\d{2}))?/i;
const RE_HORA_ISO = /\b(\d{1,2}):(\d{2})\b/;
const RE_HORA_HS = /\b(\d{1,2})\s*(?:hs|h)\b/i;
const RE_HORA_SOLA = /\b(1[6-9]|2[0-3])\b/;

// Tipos de cancha: "fútbol 5", "futbol7", "f5", "f7".
const RE_FUTBOL = /\bf[uú]tbol[\s-]?(\d)\b/i;
const RE_F_CORTA = /\bf(\d)\b/i;

// Confirmación explícita del usuario. Se usan límites Unicode porque `í`
// no es carácter de palabra para `\b` ("sí" no matchearía con `\b`).
const RE_CONFIRMAR = /(?<![\p{L}])(?:s[ií]|dale|confirmo|confirmar|perfecto)(?![\p{L}])/iu;

// Teléfono: dígitos con espacios, puntos o guiones (8 a 15 dígitos tras limpiar).
const RE_TELEFONO_CHAT = /\+?\d[\d\s.-]{6,}\d/;
const RE_TELEFONO_LIMPIO = /^\+?\d{8,15}$/;

/**
 * Implementación por defecto del `Interprete`: reglas y expresiones
 * regulares, sin API externa. Es determinista y gratis; su lectura
 * después se valida con `interpretacionSchema` (esquema compartido).
 */
export class InterpreteReglas implements Interprete {
  async interpretar(mensaje: string, contexto: ContextoInterpretacion): Promise<Lectura> {
    const lectura: Lectura = {};

    // Sacamos la fecha ISO del texto de trabajo para que sus dígitos no se
    // confundan con una hora o con un teléfono ("2030-06-21" no es "a las 21").
    const texto = mensaje.replace(RE_FECHA_ISO, ' ');

    // --- fecha ---
    const fechaIso = mensaje.match(RE_FECHA_ISO);
    if (fechaIso?.[1] !== undefined) {
      lectura.fecha = fechaIso[1];
    } else if (RE_PASADO_MANANA.test(mensaje)) {
      lectura.fecha = sumarDias(contexto.hoy, 2);
    } else if (RE_MANANA.test(mensaje)) {
      lectura.fecha = sumarDias(contexto.hoy, 1);
    } else if (RE_HOY.test(mensaje)) {
      lectura.fecha = contexto.hoy;
    }

    // --- hora de inicio ---
    const hora = extraerHora(texto);
    if (hora !== undefined) {
      lectura.horaInicio = hora;
    }

    // --- tipo de cancha ---
    const tipo = texto.match(RE_FUTBOL) ?? texto.match(RE_F_CORTA);
    if (tipo?.[1] === '5' || tipo?.[1] === '7') {
      lectura.tipoCancha = `futbol${tipo[1]}` as TipoCancha;
    }

    // --- confirmación ---
    if (RE_CONFIRMAR.test(mensaje)) {
      lectura.confirmar = true;
    }

    // --- nombre y teléfono: solo cuando el asistente los está pidiendo ---
    // (así un número suelto en cualquier mensaje no se toma por contacto).
    if (contexto.esperandoDatos) {
      const coincidencia = texto.match(RE_TELEFONO_CHAT);
      if (coincidencia) {
        const telefono = coincidencia[0].replace(/[^\d+]/g, '');
        if (RE_TELEFONO_LIMPIO.test(telefono)) {
          lectura.telefono = telefono;
          const nombre = texto
            .replace(RE_TELEFONO_CHAT, ' ')
            .replace(/[¿?¡!.,;:]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (nombre.length >= 2 && nombre.length <= 60) {
            lectura.nombreCliente = nombre;
          }
        }
      }
    }

    return lectura;
  }
}

/** Primera hora detectada, con el formato de los turnos (HH:MM). */
function extraerHora(texto: string): string | undefined {
  const coincidencias = [
    texto.match(RE_HORA_CONTEXTO),
    texto.match(RE_HORA_ISO),
    texto.match(RE_HORA_HS),
    texto.match(RE_HORA_SOLA),
  ];
  const primera = coincidencias.find((coincidencia) => coincidencia !== null);
  if (primera?.[1] === undefined) return undefined;

  const hora = Number(primera[1]);
  if (!Number.isInteger(hora)) return undefined;

  // Sin minutos indicados se usa :00 (los turnos son en punto); si los trae
  // ("21:30"), se respeta y el esquema compartido dirá si ese turno existe.
  const minutos = primera[2] ?? '00';
  return `${String(hora).padStart(2, '0')}:${minutos}`;
}
