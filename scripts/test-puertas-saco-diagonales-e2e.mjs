// Solo la aislada; prueba el acabado del saco en todos los modelos y captura los dos temas de escritorio.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BASE_URL, openApp, pick, empezarPuerta, partePuerta, cortePuerta, campoPuerta } from '../.claude/skills/running-toldos-testar/drive.mjs';

const salida = 'tmp/ui-audit/plano-apilables'; fs.mkdirSync(salida, { recursive: true });
const etiqueta = 'Acabado del saco';
for (const viewport of [{ width: 1280, height: 720 }, { width: 1600, height: 1000 }]) {
  const { browser, page, errors } = await openApp(viewport);
  try {
    await empezarPuerta(page);
    const llenar = (nombre, valor) => campoPuerta(page, nombre, valor);
    for (const modelo of ['Enrollable', 'Apilable', 'Autorreparable']) {
      await partePuerta(page, 'Medidas');
      await pick(page, 'Tipo de puerta', modelo, page.locator('.puertas-pantalla'));
      for (const [k, v] of [['Frente (mm)', 426], ['Alto (mm)', 515], ['OF de puerta', '0299699'], ['Color de puerta', 'BLANCO 9016']]) await llenar(k, v);
      await partePuerta(page, 'Otros ajustes');
      for (const [k, v] of [['Rollo de lona (mm)', 300], ['Rollo transparente (mm)', 140]]) await llenar(k, v);
      await partePuerta(page, 'Saco');
      if (modelo === 'Enrollable') assert.match(await page.getByRole('combobox', { name: etiqueta }).innerText(), /Negro/);
      await pick(page, etiqueta, 'Negro', page);
      assert.equal(await page.locator('.puerta-config-alzado svg text').filter({ hasText: 'SACO 900 GR AMARILLO/NEGRO' }).count(), 0);
      await pick(page, etiqueta, 'Amarillo con franjas negras', page);
      await page.locator('.puerta-config-alzado svg text').filter({ hasText: 'SACO 900 GR AMARILLO/NEGRO' }).waitFor();
      for (const tema of ['claro', 'oscuro']) {
        const oscuro = await page.locator('html').getAttribute('data-theme') === 'dark';
        if ((tema === 'oscuro') !== oscuro) await page.getByRole('button', { name: tema === 'oscuro' ? 'Pasar a modo oscuro' : 'Pasar a modo claro', exact: true }).click();
        await page.locator('.puerta-config-alzado').evaluate(e => e.scrollIntoView({ block: 'start' }));
        await page.screenshot({ path: `${salida}/${modelo}-${tema}-${viewport.width}x${viewport.height}.png` });
      }
    }
    // Autorreparable válida: el dato viaja al servidor y vuelve como rótulo de saco, material amarillo.
    await partePuerta(page, 'Otros ajustes');
    await page.getByLabel(/^Confirmado con el dibujo/).check();
    await llenar('Rollo de saco (mm)', 300);
    const datos = await cortePuerta(page);
    const cortes = datos.cortes ?? datos.vista?.cortes;
    assert.ok(cortes?.some(c => c.entidades.textos.some(t => t.valor.includes('SACO AMARILLO/NEGRO'))), 'El servidor debe indicar la impresión en el saco.');
    assert.ok(cortes.some(c => c.material === 'LAC900 AMARILLO' && c.entidades.textos.some(t => t.valor.includes('SACO AMARILLO/NEGRO'))), JSON.stringify(cortes.map(c => c.material)));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
console.log(`Acabado del saco: tres modelos, dos temas y dos resoluciones; API aislada ${BASE_URL}. Capturas en ${salida}.`);
