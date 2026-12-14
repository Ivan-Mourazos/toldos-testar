import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { prepararArchivosCorte } from '../../src/corteLonaArchivos.js';
import { crearEstadoCorteLona } from '../../src/corteLonaEstado.js';
import { crearOdaConverter } from '../../src/odaConverter.js';
import { renderizarPaginasDxf } from '../../src/cadPaginas/renderDxfSvg.ts';
import { generarCorteLona } from '../../src/domain/corteLona/index.js';
import { pedido5652 } from '../../src/domain/corteLona/fixtures/pedido5652.js';

const pedido = 'AR2605652';
const red = String.raw`\\192.168.0.128\Oftecnica\Oficina Tecnica\DXF PRUEBAS WEB\TOLDOS\AR2605652 FALDONES WEB`;
const locales = path.resolve(import.meta.dirname, '../../tmp/AR2605652-web');
const capturas = path.resolve(import.meta.dirname, '../../tmp/ui-audit/faldones-5652');
const nombres = [`${pedido} (plano).dwg`, `${pedido}.dxf`];

async function generar() {
  const temporal = path.join(locales, 'temp');
  await fs.mkdir(temporal, { recursive: true });
  await fs.mkdir(capturas, { recursive: true });
  process.env.TEMP = temporal;
  process.env.TMP = temporal;
  const oda = crearOdaConverter({ executable: path.join(homedir(), 'tools', 'oda', 'ODAFileConverter.exe'), tempRoot: temporal });
  const order = pedido5652();
  const ofStockSacos = '0230811';
  const resultado = generarCorteLona(order, { ofStockSacos });
  const corteLona = crearEstadoCorteLona(order, { resultado, ofStockSacos });
  // Los mismos preparadores que usa la web para el plano y el envío al bot.
  const entrada = { order, corteLona, oda, settings: { productionEnabled: true, corteDirectoEnabled: false }, soloContenido: true };
  const plano = await prepararArchivosCorte({ ...entrada, tipo: 'plano' });
  const bot = await prepararArchivosCorte({ ...entrada, tipo: 'bot' });
  const archivos = [...plano.files, ...bot.files];
  assert.deepEqual(archivos.map(f => f.filename), nombres);
  assert.equal(archivos[0].contents.subarray(0, 6).toString(), 'AC1032');
  const dxfRevision = await oda.convertir(archivos[0].contents, { desde: 'dwg', hasta: 'dxf' });
  // Las rayas de obra se ven en CAD. Su capa en FALDON.dwg está excluida al imprimir.
  const paginas = renderizarPaginasDxf(dxfRevision, { trazosModelo: true, mostrarCapasNoImprimibles: ['vent-pre-noimpr'] });
  assert.deepEqual(paginas.map(p => p.nombre), ['FALDÓN A', 'FALDÓN B']);
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1800, height: 1280 } });
    for (const [i, pagina] of paginas.entries()) {
      await page.setContent(`<style>body{margin:0}svg{display:block;width:1800px;height:auto}</style>${pagina.svg}`);
      await page.locator('svg').screenshot({ path: path.join(capturas, `plano-${i === 0 ? 'A' : 'B'}.png`) });
    }
  } finally {
    await browser.close();
  }
  for (const { filename, contents } of archivos) await fs.writeFile(path.join(locales, filename), contents);
  await fs.writeFile(path.join(locales, 'plano-reconvertido.dxf'), dxfRevision);
  console.log(locales, nombres, capturas);
}

async function publicar() {
  const reemplazo = await Promise.all(nombres.map(n => fs.readFile(path.join(locales, n))));
  assert.equal(reemplazo[0].subarray(0, 6).toString(), 'AC1032');
  await Promise.all(['plano-A.png', 'plano-B.png'].map(n => fs.access(path.join(capturas, n))));
  const destinos = nombres.map(n => path.join(red, n));
  for (const destino of destinos) assert((await fs.lstat(destino)).isFile(), `El destino no es un archivo: ${destino}`);
  for (const [i, destino] of destinos.entries()) {
    await fs.writeFile(destino, reemplazo[i]);
    assert((await fs.readFile(destino)).equals(reemplazo[i]), `No coincide ${destino}`);
  }
  console.log(red, nombres);
}

const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 1 && args[0] === '--publicar'), 'Uso: node generar-5652.mjs [--publicar]');
await (args.length ? publicar() : generar());
