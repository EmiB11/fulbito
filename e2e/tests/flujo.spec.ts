import { expect, test } from '@playwright/test';

import { crearReserva, digitosTipeables, fechaTipeable, nombreUnico, tabHasta } from './ayudas';

test('flujo principal: reservar, verla en el listado y cancelarla (punto 8)', async ({ page }) => {
  const nombre = nombreUnico('Pedro E2E');
  const fecha = fechaTipeable();

  // 1) Se crea la reserva desde el formulario.
  await crearReserva(page, { nombre, fecha });

  // 2) Se abre el panel desde el enlace de confirmación.
  await page.getByRole('link', { name: 'Ver en el panel' }).click();
  await expect(page).toHaveURL('/reservas');

  // 3) La búsqueda (con debounce) la encuentra en el listado; la URL guarda
  //    el filtro, así que el enlace es compartible (punto 4).
  await page.getByLabel('Buscar por nombre').fill(nombre);
  await expect(page).toHaveURL(/q=/);
  const fila = page.getByRole('row').filter({ hasText: nombre });
  await expect(fila).toBeVisible();

  // 4) Se cancela: la fila cambia al instante y el servidor lo confirma.
  await fila.getByRole('button', { name: 'Cancelar' }).click();
  await expect(fila).toContainText('Cancelada');
});

test('crea una reserva usando solo el teclado, sin mouse (punto 7)', async ({ page }) => {
  const nombre = nombreUnico('Solo Teclado');
  const fecha = fechaTipeable();

  await page.goto('/reservas/nueva');

  // Cancha: Tab hasta el select y flecha abajo para elegir la primera.
  await tabHasta(page, '#cancha');
  await page.keyboard.press('ArrowDown');

  // Fecha: se tipean los dígitos en orden día-mes-año (como el navegador
  // locale es-AR espera); la fecha elegida tiene día = mes, así que el
  // resultado es el mismo con el orden inverso.
  await tabHasta(page, '#fecha');
  await page.keyboard.type(digitosTipeables(fecha));

  // Horario: esperar a que carguen los turnos y marcar el primero con espacio.
  await expect(page.locator('input[type="radio"]').first()).toBeVisible();
  await tabHasta(page, 'input[type="radio"]:not([disabled])');
  await page.keyboard.press('Space');

  await tabHasta(page, '#nombreCliente');
  await page.keyboard.type(nombre);
  await tabHasta(page, '#telefono');
  await page.keyboard.type('1122334455');

  // Enviar con Enter, sin tocar el mouse.
  await tabHasta(page, 'button[type="submit"]');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('status').filter({ hasText: 'Reserva confirmada' })).toBeVisible();
});

test('el filtro aplicado se guarda en la URL y sobrevive a recargar (punto 4)', async ({
  page,
}) => {
  await page.goto('/reservas');

  // Se aplica un filtro y la URL lo refleja.
  await page.getByLabel('Estado', { exact: true }).selectOption('confirmada');
  await expect(page).toHaveURL(/estado=confirmada/);

  // Al recargar (enlace compartido en otra pestaña) la vista se mantiene.
  await page.reload();
  await expect(page).toHaveURL(/estado=confirmada/);
  await expect(page.getByLabel('Estado', { exact: true })).toHaveValue('confirmada');

  // Con el filtro de confirmadas no debería verse ninguna cancelada.
  await expect(page.getByRole('cell', { name: 'Cancelada', exact: true })).toHaveCount(0);
});
