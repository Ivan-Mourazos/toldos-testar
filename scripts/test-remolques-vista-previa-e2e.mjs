// Prueba e2e del botón «Vista previa del PDF» de Remolques (fase 4, tarea 7): con un elemento
// incompleto explica qué falta; con una lona y un baquetón de la fixture abre el visor con 2 páginas.
// Con un pedido ficticio de RPS obtenido de una vez —un elemento por línea
// (Iván, 30/09/2026)—, la vista previa sigue desactivada y dice qué le falta al primero.
// Capturas en tmp/ui-audit/remolques-7/. Ejecutar con la aislada en marcha:
//   node scripts/test-remolques-vista-previa-e2e.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buscarPedido, openApp, empezarPedido } from '../.claude/skills/running-toldos-testar/drive.mjs';
import { editor, elegir, teclearCaso, simularRps } from './lib/remolques-e2e.mjs';

const casos = JSON.parse(fs.readFileSync('src/remolques/__fixtures__/produccion-2026-09.json', 'utf8'));
const lona = casos.find((c) => c.caso === 'lona-24');
const baqueton = casos.find((c) => c.caso === 'baqueton-28');
const DIR = 'tmp/ui-audit/remolques-7';
fs.mkdirSync(DIR, { recursive: true });

for (const tema of ['claro', 'oscuro']) {
  for (const [width, height] of [[1280, 720], [1600, 1000]]) {
    const { browser, page, errors } = await openApp({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(30000);
    try {
      if (tema === 'oscuro') {
        await page.evaluate(() => localStorage.setItem('toldos-tema', 'dark'));
        await page.reload();
        await page.getByRole('button', { name: 'Nuevo pedido', exact: true }).waitFor();
      }
      await empezarPedido(page, 'Remolques', 'Remolque');
      await page.getByLabel('Pedido', { exact: true }).fill('AR.26.99989');
      const boton = page.getByRole('button', { name: 'Vista previa', exact: true });
      assert.ok(await boton.isDisabled(), 'con el elemento vacío el botón está desactivado');
      const aviso = page.locator('.rem-pdf-falta');
      assert.match(await aviso.innerText(), /^Para la vista previa del PDF falta: A · Remolque: /, 'explica qué falta');
      await page.screenshot({ path: `${DIR}/falta-${tema}-${width}.png` });

      await teclearCaso(page, lona);
      await page.getByRole('button', { name: '+ Baquetón' }).click();
      await teclearCaso(page, baqueton);
      await aviso.waitFor({ state: 'detached' });
      assert.ok(await boton.isEnabled(), 'con todo completo el botón se activa');
      await boton.click();
      const preparando = page.getByRole('button', { name: 'Preparando…' });
      await preparando.waitFor();
      assert.ok(await preparando.isDisabled(), 'mientras prepara no admite otro clic');
      await page.screenshot({ path: `${DIR}/preparando-${tema}-${width}.png` });
      const visor = page.getByRole('dialog', { name: 'Vista previa de la hoja de taller' });
      await visor.waitFor({ timeout: 60000 });
      await visor.getByText(/Página 1 de 2/).waitFor({ timeout: 30000 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${DIR}/visor-${tema}-${width}.png` });
      await page.keyboard.press('Escape');
      await visor.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Vista previa');
      assert.deepEqual(errors, [], 'sin errores de consola');
      console.log(`OK ${tema} ${width}`);
    } finally {
      await browser.close();
    }
  }
}

// Un pedido obtenido de RPS: sus elementos llegan con lo que RPS da y la vista previa espera al resto.
const PEDIDO_RPS = 'AR.26.04286';
{
  const { browser, page, errors } = await openApp({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(30000);
  try {
    await simularRps(page, PEDIDO_RPS);
    await page.getByLabel('Buscar pedido', { exact: true }).fill(PEDIDO_RPS);
    // Escribir el número no trae nada (Iván, 01/10/2026): los elementos salen al pulsar «Obtener».
    await page.waitForTimeout(1200);
    assert.equal(await page.locator('.rem-pestana-abrir').count(), 0, 'escribir el número no crea elementos');
    await buscarPedido(page, PEDIDO_RPS);
    await page.waitForFunction(() => document.querySelectorAll('.rem-pestana-abrir').length === 3);
    const boton = page.getByRole('button', { name: 'Vista previa', exact: true });
    assert.ok(await boton.isDisabled(), 'con lo que RPS no da, el botón está desactivado');
    assert.equal(await page.locator('.rem-pdf-falta').innerText(),
      'Para la vista previa del PDF falta: A · Remolque 250×143: Elige la goma del contorno o marca «Sin goma».');
    await elegir(page, editor(page), 'goma', 'Sin goma');
    assert.match(await page.locator('.rem-pdf-falta').innerText(),
      /^Para la vista previa del PDF falta: A · Remolque 250×143: Elige el tipo de perfil del remolque\.$/, 'dice qué le falta al primero');
    await page.screenshot({ path: `${DIR}/rps-falta-claro-1280.png` });
    assert.deepEqual(errors, [], 'sin errores de consola');
    console.log(`OK ${PEDIDO_RPS}: 3 elementos de RPS y la vista previa dice qué falta`);
  } finally {
    await browser.close();
  }
}
