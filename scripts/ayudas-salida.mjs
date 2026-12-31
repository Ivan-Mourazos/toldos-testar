// Las salidas de la ficha de un pedido, iguales en toldos, puertas y remolques: «Pasar a producción» y
// «Hacer por separado». Las usan los recorridos que generan archivos (siempre en una web aislada).

import fs from 'node:fs/promises';
import path from 'node:path';

// Lonas del catálogo que la web lleva dentro: al pasar a producción se comprueba que existan, y la aislada no tiene RPS.
export const LONA_AZUL = 'ALPHAAZ15P250|||250|||PVC 580 AZUL 5015|||PLASTICA (LONA)';
export const LONA_BLANCA = 'STPLUSBL10P250|||250|||PVC 580 BLANCO|||PLASTICA (LONA)';

/** Abre «Pasar a producción» y lo confirma. `alAbrir(dialogo)` mira el destino antes de confirmar. */
export async function pasarAProduccion(page, codigo, alAbrir) {
  // CoordinaOT se guarda 30 s: tras cambiar una aprobación, el botón puede tardar en activarse.
  await page.getByRole('button', { name: 'Pasar a producción', exact: true }).click({ timeout: 90_000 });
  const dialogo = page.getByRole('dialog', { name: `Pasar a producción · ${codigo}`, exact: true });
  await dialogo.waitFor();
  if (alAbrir) await alAbrir(dialogo);
  await dialogo.getByRole('button', { name: 'Pasar a producción', exact: true }).click();
}

/** «Hacer por separado» › una de sus opciones. */
export async function hacerPorSeparado(page, opcion) {
  await page.getByRole('button', { name: 'Hacer por separado', exact: true }).click();
  await page.getByRole('menuitem', { name: opcion, exact: true }).click();
}

/** «DXF de corte» con el destino ya elegido: maquina, dxfs o descarga. Devuelve el diálogo, sin confirmar. */
export async function elegirDxf(page, destino) {
  await hacerPorSeparado(page, 'DXF de corte');
  const dialogo = page.getByRole('dialog', { name: 'DXF de corte', exact: true });
  await dialogo.waitFor();
  await page.locator('#destino-dxf').selectOption(destino);
  return dialogo;
}

const SI = ['Sí, mandar a la máquina', 'Sí, sustituir', 'Sí, reservarlas', 'Aceptar los cambios'];

/** Contesta que sí a las preguntas hasta que se cumpla `hasta`. Una pregunta que no se espera es un fallo. */
export async function contestar(page, hasta, { botones = SI, alPreguntar, limite = 90_000 } = {}) {
  const pregunta = page.getByRole('alertdialog');
  for (const fin = Date.now() + limite; Date.now() < fin; await page.waitForTimeout(200)) {
    // Mientras rehace el corte, el servidor puede cerrar una conexión en reposo justo al reutilizarla: el navegador
    // reintenta solo y aquí se vuelve a mirar en la vuelta siguiente.
    const listo = await Promise.resolve(hasta()).catch((e) => { if (e.cause?.code !== 'ECONNRESET') throw e; return false; });
    if (listo) return;
    if (!await pregunta.isVisible()) continue;
    const texto = await pregunta.innerText().catch(() => '');
    if (!texto) continue;
    const nombres = await pregunta.getByRole('button').allInnerTexts().catch(() => []);
    const si = botones.find((b) => nombres.some((n) => n.trim() === b));
    if (!si) throw new Error(`Pregunta inesperada: ${texto}`);
    await alPreguntar?.(texto);
    await pregunta.getByRole('button', { name: si, exact: true }).click({ timeout: 3000 }).catch(() => { /* ya se estaba cerrando */ });
  }
  throw new Error(`No terminó. ${(await page.locator('body').innerText()).slice(0, 1500)}`);
}

/**
 * Borra los PDF de entregas (`CODIGO-N.pdf`) que dejó un caso anterior dentro de la web aislada. La web numera mirando
 * la carpeta: al volver a sembrar el mismo pedido, sin esto abriría la entrega siguiente.
 */
export async function quitarEntregas(carpeta, codigo) {
  if (!path.resolve(carpeta).startsWith(path.resolve(import.meta.dirname, '..', 'tmp') + path.sep)) throw new Error('Solo se borra dentro de tmp.');
  for (const f of await fs.readdir(carpeta, { recursive: true, withFileTypes: true })) {
    if (f.isFile() && f.name.startsWith(`${codigo}-`) && /-\d+\.pdf$/i.test(f.name)) await fs.rm(path.join(f.parentPath, f.name));
  }
}

/** Quita los avisos para que no tapen una captura. Uno que ya se está yendo solo no es un fallo. */
export async function cerrarAvisos(page) {
  const cerrar = page.getByRole('button', { name: 'Cerrar notificación', exact: true });
  for (let i = 0; i < 12 && await cerrar.count(); i += 1) await cerrar.first().click({ timeout: 1500 }).catch(() => {});
}
