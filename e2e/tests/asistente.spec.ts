import { expect, test } from '@playwright/test';

/**
 * Asistente (fase 8, spec 13): el chat entiende el pedido del texto libre,
 * ofrece el turno libre, pide los datos y crea la reserva con el mismo
 * servicio que usa el formulario. La IA no decide la disponibilidad.
 */
test('reserva un turno conversando con el asistente', async ({ page }) => {
  await page.goto('/asistente');

  // Estado vacío: todavía no hay mensajes y se muestra un ejemplo.
  await expect(page.getByRole('status')).toContainText('Todavía no hay mensajes');

  const mensaje = page.getByLabel('Mensaje para el asistente');
  const botonEnviar = page.getByRole('button', { name: 'Enviar' });

  // 1) Pedido: el intérprete extrae fecha y hora del texto libre.
  await mensaje.fill('¿Hay cancha el 2030-06-10 a las 21?');
  await botonEnviar.click();
  await expect(page.getByText(/Encontré lugar/)).toBeVisible();

  // 2) Confirmación, enviada con Enter (teclado, como en cualquier chat).
  await mensaje.fill('sí');
  await mensaje.press('Enter');
  await expect(page.getByText(/nombre y teléfono/)).toBeVisible();

  // 3) Contacto: la reserva se crea en el repositorio, no en el chat.
  await mensaje.fill('Ana Chat 1199887766');
  await botonEnviar.click();
  await expect(page.getByText(/Reserva confirmada/)).toBeVisible();

  // La reserva aparece en el panel como cualquier otra.
  await page.goto('/reservas?fecha=2030-06-10');
  await expect(page.getByRole('row').filter({ hasText: 'Ana Chat' })).toBeVisible();
});
