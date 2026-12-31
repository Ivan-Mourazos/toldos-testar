// Guardar una puerta, revisar su ficha, pasarla a producción y guardar otra copia del DXF.
// PUERTO=4550 N=2 node scripts/pasar-recorridos.mjs puertas-pedidos
// Capturas en tmp/ui-audit/puertas-fase2/ (claro y oscuro, 1280×720 y 1600×1000). Al acabar deja la
// generación apagada y el CoordinaOT simulado como al principio.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_URL, openApp, empezarPuerta, partePuerta, campoPuerta } from '../.claude/skills/running-toldos-testar/drive.mjs';

const FAKE = `http://127.0.0.1:${process.env.FAKE_COORDINA_PORT || 4320}`;
const SALIDA = 'tmp/ui-audit/puertas-fase2';
fs.mkdirSync(SALIDA, { recursive: true });
const ANIO = String(new Date().getFullYear());
const CODIGO = `AR${ANIO.slice(2)}99601`;
const OF = '0299601';
const json = (datos) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos ?? {}) });
async function api(ruta, init) {
  const r = await fetch(`${BASE_URL}${ruta}`, init);
  return { status: r.status, datos: await r.json().catch(() => null) };
}

const { settings: ajustes } = (await api('/api/workflow/settings')).datos;
const TMP = path.resolve('tmp');
for (const clave of ['remolquesRevisionDirectory', 'corteLonaPlanoDirectory', 'corteLonaDxfDirectory', 'corteMaquinaDxfDirectory', 'corteMaquinaCmtDirectory']) {
  const ruta = path.resolve(String(ajustes[clave] || '').replace('{YYYY}', ANIO));
  assert.ok(ajustes[clave] && ruta.startsWith(`${TMP}${path.sep}`), `${clave} tiene que estar dentro de tmp/: «${ajustes[clave]}»`);
}
const ponerGeneracion = (activa) => api('/api/workflow/settings', { ...json({ ...ajustes, productionEnabled: activa }), method: 'PUT' });
const enMaquina = [['corteMaquinaDxfDirectory', '.dxf'], ['corteMaquinaCmtDirectory', '.cmt']]
  .map(([clave, ext]) => path.join(path.resolve(ajustes[clave].replace('{YYYY}', ANIO)), CODIGO + ext));
for (const fichero of enMaquina) fs.rmSync(fichero, { force: true });
const pedidoJson = path.join(ajustes.remolquesRevisionDirectory, 'puertas', `${CODIGO}.json`);
const planos = path.resolve(ajustes.corteLonaPlanoDirectory.replace('{YYYY}', ANIO));
fs.rmSync(pedidoJson, { force: true });
for (const ext of ['dwg', 'dxf']) fs.rmSync(path.join(planos, `${CODIGO}.${ext}`), { force: true });
fs.rmSync(path.resolve(ajustes.corteLonaDxfDirectory.replace('{YYYY}', ANIO), `${CODIGO}.dxf`), { force: true });
await fetch(`${FAKE}/__reset`, json());
await ponerGeneracion(false);

const comprobado = [];
// openApp exige la aislada en simulación: la generación se enciende después de abrir.
const { browser, page, errors } = await openApp({ width: 1280, height: 720 });
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.route('**/api/catalog/fabrics/grupo?*', route => route.fulfill({ json: { items: [] } }));
await ponerGeneracion(true);
try {
  // 1. Configurar la puerta habitual (AR2605134: tres enrollables 212 × 360) y guardarla para revisión.
  page.on('response', async r => { if (r.status() >= 400 && r.url().includes(CODIGO)) console.log(r.status(), new URL(r.url()).pathname, (await r.text()).slice(0,350)); });
  await empezarPuerta(page);
  const llenar = (nombre, valor) => campoPuerta(page, nombre, valor);
  for (const [k, v] of [['Número de pedido de Puertas', CODIGO], ['Cliente de Puertas', 'PORTANOVA PRUEBA'], ['OF de puerta', OF], ['Frente (mm)', 212], ['Alto (mm)', 360],
    ['Cantidad de puertas iguales', 3], ['Color de puerta', 'AZUL 5002']] ) await llenar(k, v);
  await partePuerta(page, 'Otros ajustes');
  for (const [k,v] of [['Rollo de lona (mm)', 300], ['Rollo transparente (mm)', 140]]) await llenar(k,v);
  await llenar('Rollo de saco (mm)', 300);
  await partePuerta(page, 'Ventanas');
  for (const [k,v] of [['T · desde arriba al eje (mm)', 169], ['D · entre ejes (mm)', 60], ['Margen lateral m (mm)', 6]]) await llenar(k, v);

  await partePuerta(page, 'E.T.');
  for (const [i, altura] of [60, 131, 191].entries()) { await page.getByRole('button', { name: 'Añadir entrada', exact: true }).click(); await llenar(`Eje tubo ${i + 1} (mm)`, altura); }

  await page.screenshot({ path: `${SALIDA}/pantalla-cabecera-1280x720.png` });
  await page.getByLabel(/^Confirmado con el dibujo/).check();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByText('Pedido guardado', { exact: true }).first().waitFor();
  const guardado = JSON.parse(fs.readFileSync(pedidoJson, 'utf8'));
  assert.equal(guardado.kind, 'puertas');
  assert.equal(guardado.summary.customer, 'PORTANOVA PRUEBA');
  assert.equal(guardado.summary.technician, 'IVÁN');
  const plano = ['dwg', 'dxf'].map((ext) => path.join(planos, `${CODIGO}.${ext}`)).find((f) => fs.existsSync(f));
  assert.ok(plano, `Al guardar tiene que salir el plano en ${planos}`);
  comprobado.push(`guardado en ${path.relative('.', pedidoJson)} y plano ${path.relative('.', plano)}`);
  await page.getByRole('region', { name: `Pedido de puertas ${CODIGO}` }).waitFor();
  await page.getByRole('button', { name: 'Nuevo pedido', exact: true }).click();
  await empezarPuerta(page);
  assert.equal(await page.getByLabel('Número de pedido de Puertas', { exact: true }).inputValue(), '');

  // 2. Pedidos: la fila con su etiqueta, el filtro «Puertas» y la ficha con los dos bloques.
  await page.getByRole('button', { name: /^Pedidos/ }).click();
  await page.getByRole('button', { name: 'Puertas', exact: true }).click();
  const fila = page.locator('.orders-row, li, tr').filter({ hasText: CODIGO }).first();
  await fila.waitFor();
  assert.ok(await fila.locator('.orders-kind-tag.is-puertas').count(), 'La fila lleva la etiqueta «Puerta».');
  await page.screenshot({ path: `${SALIDA}/pedidos-filtro-1280x720.png` });
  await fila.getByText(CODIGO).first().click();
  await page.getByRole('region', { name: `Pedido de puertas ${CODIGO}` }).waitFor();
  await page.locator('.documento-corte svg[role=img]').first().waitFor();
  assert.ok(await page.locator('.documento-planteamiento svg[role="img"]').count() >= 1, 'El planteamiento enseña el alzado.');
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1600, height: 1000 }]) {
    await page.setViewportSize(viewport);
    for (const tema of ['claro', 'oscuro']) {
      const actual = await page.locator('html').getAttribute('data-theme');
      if ((tema === 'oscuro') !== (actual === 'dark')) await page.getByRole('button', { name: tema === 'oscuro' ? 'Pasar a modo oscuro' : 'Pasar a modo claro', exact: true }).click();
      const base = `${SALIDA}/ficha-${tema}-${viewport.width}x${viewport.height}`;
      await page.locator('.review-reader-header').evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: `${base}-arriba.png` });
      await page.locator('.review-documentos').evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: `${base}-documentos.png` });
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  comprobado.push('ficha en Pedidos con alzado y corte (capturas en claro y oscuro)');

  // 3. La salida completa genera la entrega y manda el DXF y el CMT a la máquina de la aislada.
  const producir = { name: 'Pasar a producción', exact: true };
  await page.getByRole('button', producir).click();
  await page.getByRole('dialog').getByRole('button', producir).click();
  async function esperarSalida(titulo) {
    const aviso = page.getByText(titulo, { exact: true }).first();
    const pregunta = page.getByRole('alertdialog');
    while (!await aviso.isVisible()) {
      await aviso.or(pregunta).first().waitFor({ timeout: 60000 }).catch(async error => {
        console.log(await page.locator('.notification-stack').innerText());
        throw error;
      });
      if (await aviso.isVisible()) return;
      const aceptar = pregunta.getByRole('button', { name: /^(Sí, mandar a la máquina|Sí, sustituir|Sí, reservarlas|Sustituir la reserva|Aceptar los cambios)$/ });
      console.log(await pregunta.innerText());
      await aceptar.click();
      await aceptar.waitFor({state:'hidden'});
    }
  }
  await esperarSalida('Pedido en producción');
  const generado = JSON.parse(fs.readFileSync(pedidoJson, 'utf8'));
  assert.equal(generado.status, 'PRODUCED');
  for (const fichero of enMaquina) assert.ok(fs.existsSync(fichero), fichero);
  comprobado.push(`generado: ${generado.production.files.map((f) => f.filename).join(', ')}`);

  // 4. Guardar otra copia en la carpeta anual de DXFs desde la ficha generada.
  await page.locator('.orders-inbox').waitFor();
  await page.getByRole('button', { name: 'Puertas', exact: true }).click();
  await page.locator('.orders-row, li, tr').filter({ hasText: CODIGO }).first().getByText(CODIGO).first().click();
  await page.locator('.documento-corte svg[role=img]').first().waitFor();
  await page.getByRole('button', { name: 'Hacer por separado' }).click();
  await page.getByRole('menuitem', { name: 'DXF de corte' }).click();
  await page.getByLabel('Destino del DXF').selectOption('dxfs');
  await page.getByRole('button', { name: 'Guardar DXF', exact: true }).click();
  await esperarSalida('DXF guardado');
  const dxf = path.resolve(ajustes.corteLonaDxfDirectory.replace('{YYYY}', ANIO), `${CODIGO}.dxf`);
  assert.ok(fs.existsSync(dxf), `Tiene que estar el DXF en ${dxf}`);
  comprobado.push(`DXF en ${path.relative('.', dxf)}`);
  await page.screenshot({ path: `${SALIDA}/ficha-generada-1280x720.png` });
  assert.deepEqual(errors, [], 'Sin errores en la consola.');
} finally {
  await browser.close();
  await ponerGeneracion(false);
  await fetch(`${FAKE}/__reset`, json()).catch(() => {});
}
console.log(`Puertas fase 2 e2e: OK\n- ${comprobado.join('\n- ')}`);
