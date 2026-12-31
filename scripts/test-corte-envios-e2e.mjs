// Solo contra una instancia aislada: todos los destinos y las capturas quedan en tmp/.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_URL, openApp } from '../.claude/skills/running-toldos-testar/drive.mjs';
import { elegirDxf } from './ayudas-salida.mjs';
import { pedidoVariasTelas } from '../src/domain/corteLona/fixtures/variasTelas.js';

const salida = path.resolve('tmp/ui-audit/corte-envios');
await fs.mkdir(salida, { recursive: true });
const json = (cuerpo, method = 'POST') => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
async function api(ruta, init) {
  const res = await fetch(BASE_URL + ruta, init);
  return { status: res.status, datos: await res.json() };
}
const { datos: { settings: iniciales } } = await api('/api/workflow/settings');
const raizTmp = path.resolve('tmp') + path.sep;
for (const [clave, valor] of Object.entries(iniciales)) {
  if (clave.endsWith('Directory') && valor) assert.ok(path.resolve(valor).startsWith(raizTmp), `${clave} fuera de tmp/: ${valor}`);
}
assert.equal(iniciales.productionEnabled, false, 'La aislada tiene que empezar en simulación.');
const { browser, page, errors } = await openApp({ width: 1600, height: 1000 });
page.setDefaultTimeout(25000);
const remolque = JSON.parse(await fs.readFile('src/remolques/corte/__fixtures__/AR2605132.json', 'utf8'));
const order = { ...pedidoVariasTelas(), orderCode: 'AR2699784', technician: 'IVÁN', customer: 'PRUEBA CORTE TOLDOS' };
const carpetaPrueba = path.dirname(iniciales.reviewDirectory);
// Solo archivos de estos dos pedidos, en las rutas tmp validadas arriba: la prueba se puede repetir.
for (const [carpeta, nombre] of [[iniciales.reviewDirectory, `${order.orderCode}.pdf`], [iniciales.remolquesRevisionDirectory, 'AR2699732.json']]) {
  await fs.rm(path.join(carpeta, nombre), { force: true });
}
const maquinaPrueba = path.join(carpetaPrueba, 'maquina-envios');
await fs.rm(maquinaPrueba, { recursive: true, force: true });
/** Lo que hay en la máquina de un pedido, en cualquier carpeta suya. */
const enMaquina = async (codigo) => (await fs.readdir(maquinaPrueba, { recursive: true })).filter((n) => path.basename(n).startsWith(codigo));
const dxfsPrueba = path.join(carpetaPrueba, 'Oficina Tecnica/2026/DXFs');
for (const nombre of await fs.readdir(dxfsPrueba).catch(() => [])) {
  if (nombre.startsWith(order.orderCode) || nombre.startsWith('AR2699732')) await fs.rm(path.join(dxfsPrueba, nombre));
}
const ajustes = { ...iniciales, productionEnabled: true,
  corteBorradoresDirectory: path.join(carpetaPrueba, 'cad-borradores'), corteBorradoresRed: String.raw`\\toldosgomez.local\DFS_POL\oftecnica\cad-borradores`,
  corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(maquinaPrueba, '{YYYY}/ARCHIVOS DXF - MAQUINA NUEVA'), corteMaquinaCmtDirectory: path.join(maquinaPrueba, '{YYYY}'),
  corteLonaDxfDirectory: path.join(carpetaPrueba, 'Oficina Tecnica/{YYYY}/DXFs') };
try {
// Con las salidas activadas (todas en tmp) el plano se escribe al guardar; en simulación no habría corte que mandar.
assert.equal((await api('/api/workflow/settings', json(ajustes, 'PUT'))).status, 200);
const corte = await api('/api/corte-lona', json({ order }));
assert.equal(corte.status, 200);
const guardado = await api('/api/reviews', json({ order, corteLona: corte.datos.corteLona, savedBy: 'IVÁN', confirmOverwrite: true, confirmPlanoOverwrite: true }));
assert.equal(guardado.status, 200, JSON.stringify(guardado.datos));
const pedidoRem = 'AR2699732';
const elementos = remolque.elementos.map((e) => ({ version: e.version, tipo: e.tipo, input: { ...e.input, cabecera: { ...e.input.cabecera, numeroPedido: pedidoRem, cliente: 'PRUEBA CORTE REMOLQUES' } } }));
const remGuardado = await api('/api/remolques/pedidos', json({ elementos, params: remolque.params, savedBy: 'IVÁN', confirmOverwrite: true }));
assert.equal(remGuardado.status, 200, JSON.stringify(remGuardado.datos));

async function capturar(nombre, dialogo = false, selector = '.corte-envios') {
  for (const [width, height] of [[1280, 720], [1600, 1000]]) {
    await page.setViewportSize({ width, height });
    for (const tema of ['light', 'dark']) {
      await page.evaluate((t) => { document.documentElement.dataset.theme = t; localStorage.setItem('toldos-tema', t); }, tema);
      if (!dialogo) await page.locator(selector).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(salida, `${nombre}-${width}-${tema === 'light' ? 'claro' : 'oscuro'}.png`) });
    }
  }
  await page.setViewportSize({ width: 1600, height: 1000 });
}
async function abrir(codigo) {
  await page.goto(`${BASE_URL}/?revisar=${codigo}`);
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Pasar a producción' && !b.disabled));
}
const pregunta = (titulo) => page.getByRole('alertdialog', { name: titulo, exact: true });
/** Lo que contesta el servidor al último envío, cuando sale bien. */
const enviado = (ruta) => page.waitForResponse((r) => r.url().endsWith(`${ruta}/enviar`) && r.status() === 200);
  for (const [producto, codigo, ruta] of [
    ['toldos', order.orderCode, `/api/reviews/${order.orderCode}/corte-lona`],
    ['remolques', pedidoRem, `/api/remolques/pedidos/${pedidoRem}/corte`],
  ]) {
    if (producto === 'toldos') {
      const sinCarpeta = await api(`${ruta}/enviar`, json({ usuario: 'IVÁN', destino: 'maquina', corteActual: true, confirmarMaquina: true }));
      assert.equal(sinCarpeta.status, 409);
      assert.match(sinCarpeta.datos.error, /carpeta de la máquina/);
      assert.equal(await fs.stat(maquinaPrueba).catch(() => null), null);
      await fs.mkdir(maquinaPrueba);
    }
    await abrir(codigo);
    await capturar(`${producto}-detalle`, true);
    let dialogo = await elegirDxf(page, 'maquina');
    await capturar(`${producto}-destino`, true);
    await dialogo.getByRole('button', { name: 'Mandar corte a la máquina', exact: true }).click();
    await pregunta('¿Mandar el corte a la máquina?').getByText('Se mandan el DXF y el CMT a la máquina de corte. Si ya se mandaron, se cortará otra vez.', { exact: true }).waitFor();
    await capturar(`${producto}-confirmacion-maquina`, true);
    await pregunta('¿Mandar el corte a la máquina?').getByRole('button', { name: 'Cancelar', exact: true }).click();
    assert.equal((await enMaquina(codigo)).length, 0, 'cancelar no manda nada');
    dialogo = await elegirDxf(page, 'maquina');
    await dialogo.getByRole('button', { name: 'Mandar corte a la máquina', exact: true }).click();
    await pregunta('¿Mandar el corte a la máquina?').getByRole('button', { name: 'Sí, mandar a la máquina', exact: true }).click();
    await page.getByText('Corte mandado a la máquina', { exact: true }).first().waitFor();
    dialogo = await elegirDxf(page, 'dxfs');
    await dialogo.getByRole('button', { name: 'Guardar DXF', exact: true }).click();
    await page.getByText('DXF guardado', { exact: true }).first().waitFor();
    // Repetir un destino pregunta antes de sustituir, y conservar no cambia nada.
    dialogo = await elegirDxf(page, 'dxfs');
    await dialogo.getByRole('button', { name: 'Guardar DXF', exact: true }).click();
    await pregunta('¿Sustituir este archivo?').waitFor();
    await capturar(`${producto}-ya-existe`, true);
    await pregunta('¿Sustituir este archivo?').getByRole('button', { name: 'Conservar los actuales', exact: true }).click();
    dialogo = await elegirDxf(page, 'maquina');
    await dialogo.getByRole('button', { name: 'Mandar corte a la máquina', exact: true }).click();
    await pregunta('¿Mandar el corte a la máquina?').getByRole('button', { name: 'Sí, mandar a la máquina', exact: true }).click();
    await pregunta('¿Sustituir estos archivos?').waitFor();
    const sustituido = enviado(ruta);
    await pregunta('¿Sustituir estos archivos?').getByRole('button', { name: 'Sí, sustituir', exact: true }).click();
    await sustituido;
    const detalleRuta = producto === 'toldos' ? `/api/reviews/${codigo}` : `/api/remolques/pedidos/${codigo}`;
    const { datos: pedido } = await api(detalleRuta);
    assert.equal(pedido.enviosCorte.length, 3);
    if (producto === 'toldos') {
      for (const envio of pedido.enviosCorte) {
        // Un solo DXF por pedido con las dos opciones dentro (el técnico de la máquina elige, 22/10/2026).
        assert.deepEqual(envio.archivos.map(a => a.filename), envio.destino === 'maquina' ? [`${codigo}.dxf`, `${codigo}.cmt`] : [`${codigo}.dxf`]);
        for (const archivo of envio.archivos.slice(0, 1)) {
          const contenido = await fs.readFile(archivo.savedPath, 'latin1');
          for (const texto of ['AZUL 5010', 'BLANCO 9016', 'A BAMBA', '0232568', 'REVÉS']) assert.ok(contenido.includes(texto));
        }
      }
    }
    assert.ok(pedido.enviosCorte.every((e) => e.usuario === 'IVÁN' && e.fecha && path.resolve(e.carpeta).startsWith(path.dirname(path.resolve(iniciales.reviewDirectory)))));
    await abrir(codigo);
    await page.locator('.corte-envios-historial').waitFor();
    // Toldos y remolques: un solo DXF por pedido, con las opciones dentro.
    dialogo = await elegirDxf(page, 'descarga');
    const [descarga] = await Promise.all([page.waitForEvent('download'), dialogo.getByRole('link', { name: 'Descargar en mi PC', exact: true }).click()]);
    assert.equal(descarga.suggestedFilename(), `${codigo}.dxf`);
    await descarga.saveAs(path.join(salida, descarga.suggestedFilename()));
    const generar = producto === 'toldos' ? `/api/reviews/${codigo}/generate-files` : `/api/remolques/pedidos/${codigo}/generar`;
    const generado = await api(generar, json({ includeNonAcrylicFabrics: false, confirmOverwrite: true }));
    assert.equal(generado.status, 200, JSON.stringify(generado.datos));
    assert.ok(generado.datos.saved.every((f) => f.type !== 'corte-lona'));
    assert.equal((await api(detalleRuta)).datos.enviosCorte.length, pedido.enviosCorte.length);
    console.log(`OK ${producto}: envío, confirmación, sustitución, descarga e historial; generar no escribe DXF.`);
  }
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByText('Corte de lona · DXFs de oficina técnica', { exact: true }).first().waitFor();
  await capturar('configuracion', false, '.workflow-route-card:nth-child(2)');
  assert.deepEqual(errors.filter((e) => !e.includes('409') && !e.includes('404')), []);
  console.log(`Capturas: ${salida}`);
} finally {
  await api('/api/workflow/settings', json(iniciales, 'PUT'));
  await browser.close();
}
