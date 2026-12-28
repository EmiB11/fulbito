import { interpretacionSchema } from '@fulbito/shared';

import { InterpreteReglas } from './InterpreteReglas';
import type { ContextoInterpretacion, Interprete, Lectura } from './Interprete';

const URL_DEFECTO = 'https://api.openai.com/v1/chat/completions';
const MODELO_DEFECTO = 'gpt-4o-mini';

type RespuestaChat = {
  choices?: { message?: { content?: string } }[];
};

/**
 * Implementación opcional con un LLM, activa solo si existe `LLM_API_KEY`.
 *
 * Pide al modelo que devuelva JSON con los mismos campos del esquema
 * compartido y **valida la respuesta con `interpretacionSchema`**: si el
 * modelo responde algo inválido o la API falla, se cae a
 * `InterpreteReglas` (la implementación sin API externa). En ningún caso
 * el LLM decide disponibilidad: eso lo resuelve `ReservaService`.
 */
export class InterpreteLlm implements Interprete {
  constructor(
    private readonly clave: string,
    private readonly opciones: { url?: string; modelo?: string } = {},
    private readonly respaldo: Interprete = new InterpreteReglas(),
  ) {}

  async interpretar(mensaje: string, contexto: ContextoInterpretacion): Promise<Lectura> {
    try {
      const respuesta = await fetch(this.opciones.url ?? URL_DEFECTO, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.clave}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.opciones.modelo ?? MODELO_DEFECTO,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: this.instrucciones(contexto) },
            { role: 'user', content: mensaje },
          ],
        }),
      });
      if (!respuesta.ok) throw new Error(`El LLM respondió ${respuesta.status}`);

      const datos = (await respuesta.json()) as RespuestaChat;
      const contenido = datos.choices?.[0]?.message?.content;
      if (!contenido) throw new Error('El LLM no devolvió contenido');

      const lectura = interpretacionSchema.safeParse(JSON.parse(contenido) as unknown);
      if (!lectura.success) throw new Error('El LLM devolvió datos inválidos');

      // El contexto manda: sin pedido de datos, el contacto no se lee.
      if (!contexto.esperandoDatos) {
        delete lectura.data.nombreCliente;
        delete lectura.data.telefono;
      }
      return lectura.data;
    } catch {
      return this.respaldo.interpretar(mensaje, contexto);
    }
  }

  private instrucciones(contexto: ContextoInterpretacion): string {
    const contacto = contexto.esperandoDatos
      ? 'Además te van a pedir nombre y teléfono: incluí "nombreCliente" y "telefono" si aparecen en el mensaje.'
      : 'NO incluyas "nombreCliente" ni "telefono".';

    return [
      'Convertí el mensaje del usuario en un objeto JSON con SOLO las claves que encuentres:',
      '- "fecha": YYYY-MM-DD (hoy es ' + contexto.hoy + '; "mañana" es el día siguiente).',
      '- "horaInicio": HH:MM en punto, entre 16:00 y 23:00.',
      '- "tipoCancha": "futbol5" o "futbol7".',
      '- "confirmar": true solo si el usuario confirma con un sí claro.',
      contacto,
      'No inventes datos: si algo no aparece, no incluyas su clave. Respondé únicamente con el JSON.',
    ].join('\n');
  }
}
