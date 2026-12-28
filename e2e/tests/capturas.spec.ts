import path from 'node:path';

import { expect, test } from '@playwright/test';

import { crearReserva, fechaTipeable, nombreUnico } from './ayudas';

/** Salida de las fotos que referencia el MANUAL.md (spec §15). */
const CARPETA = path.join(__dirname, '..', '..', 'docs', 'capturas');

/**
 * Recorre los flujos del manual con la app real y guarda una captura por
 * paso: hacer una reserva, buscar y filtrar, abrir un enlace con filtros,
 * marcar la seña y cancelar. Se corre con `npm run capturas`.
 */
test('genera las capturas del manual', async ({ page }) => {
  const nombre = nombreUnico('Laura Manual');
  const fecha = fechaTipeable(30);

  // 1) Hacer una reserva: confirmación con enlace al panel.
  await crearReserva(page, { nombre, fecha });
  await page.screenshot({ path: path.join(CARPETA, '01-hacer-reserva.png'), fullPage: true });

  // 2) Buscar y filtrar: el panel encuentra la reserva por nombre.
  await page.getByRole('link', { name: 'Ver en el panel' }).click();
  await page.getByLabel('Buscar por nombre').fill(nombre);
  const fila = page.getByRole('row').filter({ hasText: nombre });
  await expect(fila).toBeVisible();
  await page.screenshot({ path: path.join(CARPETA, '02-buscar-y-filtrar.png'), fullPage: true });

  // 3) Enlace con filtros: abrir la URL con parámetros reproduce la vista.
  await page.goto(`/reservas?fecha=${fecha}&cancha=cancha-1`);
  await expect(fila).toBeVisible();
  await page.screenshot({
    path: path.join(CARPETA, '03-enlace-con-filtros.png'),
    fullPage: true,
  });

  // 5) Marcar la seña como pagada. Es el paso 5 del manual pero se ejecuta
  //    antes de cancelar: la acción solo aparece mientras la reserva siga
  //    confirmada con seña pendiente.
  await fila.getByRole('button', { name: 'Marcar seña pagada' }).click();
  await expect(fila).toContainText('Pagada');
  await page.screenshot({
    path: path.join(CARPETA, '05-marcar-sena-pagada.png'),
    fullPage: true,
  });

  // 4) Cancelar la reserva: la fila queda cancelada. Se captura al final
  //    porque antes hay que marcar la seña (la acción solo aparece mientras
  //    la reserva siga confirmada).
  await fila.getByRole('button', { name: 'Cancelar' }).click();
  await expect(fila).toContainText('Cancelada');
  await page.screenshot({ path: path.join(CARPETA, '04-cancelar-reserva.png'), fullPage: true });

  // 6) Asistente: el chat entiende el pedido, ofrece el turno y arma la
  //    reserva por conversación (fase 8).
  await page.goto('/asistente');
  const chat = page.getByLabel('Mensaje para el asistente');
  await chat.fill('¿Hay cancha el 2030-06-10 a las 21?');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText(/Encontré lugar/)).toBeVisible();
  await chat.fill('sí');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText(/nombre y teléfono/)).toBeVisible();
  await chat.fill('Ana Pérez 1199887766');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText(/Reserva confirmada/)).toBeVisible();
  await page.screenshot({ path: path.join(CARPETA, '06-asistente.png'), fullPage: true });
});
