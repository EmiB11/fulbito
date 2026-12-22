import { expect, type Page } from '@playwright/test';

/**
 * Fecha futura cuyo día y mes son iguales (01/01, 02/02, …).
 *
 * El input `type="date"` tipea los dígitos en el orden que muestre el
 * navegador (DD/MM o MM/DD); con día = mes el resultado es el mismo en
 * cualquier orden, así el teclado del test no depende de la configuración
 * regional. Queda siempre fuera de las fechas sembradas (hoy + 5).
 */
export function fechaTipeable(diasMin = 25): string {
  const inicio = new Date();
  inicio.setDate(inicio.getDate() + diasMin);
  for (let i = 0; i < 400; i++) {
    const fecha = new Date(inicio);
    fecha.setDate(inicio.getDate() + i);
    if (fecha.getDate() === fecha.getMonth() + 1) {
      const mes = String(fecha.getMonth() + 1).padStart(2, '0');
      const dia = String(fecha.getDate()).padStart(2, '0');
      return `${fecha.getFullYear()}-${mes}-${dia}`;
    }
  }
  throw new Error('No se encontró una fecha futura con día igual al mes');
}

/** Nombre de cliente único por ejecución para no pisar reservas de antes. */
export function nombreUnico(prefijo: string): string {
  return `${prefijo} ${Date.now()}`;
}

/**
 * Dígitos en el orden en que Chromium (locale es-AR) espera tipear la fecha:
 * día, mes y año (`02022027`). La fecha tipeable tiene día = mes, así que
 * además aguanta el orden inverso mm/dd por si el navegador lo muestra otro.
 */
export function digitosTipeables(fecha: string): string {
  const partes = fecha.split('-');
  const anio = partes[0] ?? '';
  const mes = partes[1] ?? '';
  const dia = partes[2] ?? '';
  return `${dia}${mes}${anio}`;
}

/** Rellena el formulario con datos válidos y envía (vía mouse o `fill`). */
export async function crearReserva(
  page: Page,
  opciones: { nombre: string; fecha: string },
): Promise<void> {
  await page.goto('/reservas/nueva');
  await page.getByRole('combobox', { name: 'Cancha', exact: true }).selectOption('cancha-1');
  await page.getByLabel('Fecha', { exact: true }).fill(opciones.fecha);
  await page.getByRole('radio', { name: '16:00', exact: true }).click();
  await page.getByLabel('Nombre y apellido', { exact: true }).fill(opciones.nombre);
  await page.getByLabel('Teléfono', { exact: true }).fill('1122334455');
  await page.getByRole('button', { name: 'Reservar', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Reserva confirmada' })).toBeVisible();
}

/**
 * Presiona Tab hasta que el foco caiga en el elemento indicado.
 * Solo teclado: no se usa el mouse en ningún paso.
 */
export async function tabHasta(page: Page, selector: string): Promise<void> {
  const objetivo = page.locator(selector).first();
  for (let i = 0; i < 40; i++) {
    if (await objetivo.evaluate((elemento) => elemento === document.activeElement)) {
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`No se alcanzó el foco en ${selector} con la tecla Tab`);
}
