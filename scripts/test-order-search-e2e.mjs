// Buscador de la portada: detecta de qué producto es el pedido, respeta las confirmaciones y conserva
// lo que hay a medias en el otro producto; lo que nadie ha tocado se vacía al salir.
// Las respuestas de RPS son ficticias (con la forma de las reales): no hace falta conexión.
//   TOLDOS_ISOLATED_URL=http://127.0.0.1:4310 node scripts/test-order-search-e2e.mjs
import assert from 'node:assert/strict';
import { addAwning, irAPortada, openApp } from '../.claude/skills/running-toldos-testar/drive.mjs';
import { buildOrderAutofill } from '../src/domain/orderAutofill.js';

const lineaRemolque = (n) => ({
  idLinea: `L${n}`, numeroLinea: n, codigoArticulo: 'LONAREMOLQUE', ordenFabricacion: `029900${n}`, cantidad: 1, tipoTrabajo: 'lona',
  largo: 250, ancho: 143, alto: 88, altoDelante: null, altoAtras: null, aguas: null, baqueton: null, ventana: true, rotulacion: true,
  tipoRotulacion: null, textoRotulacion: null, recogidaDelante: false, recogidaAtras: true,
  materialRps: { gramaje: 580, color: 'VERDE 6024', texto: 'PVC 580 · color VERDE 6024' }, materialSugerido: null,
  descripcion: 'LONA REMOLQUE', detalle: `CONFECCION DE LONA REMOLQUE ${n}`, requiereRevision: false,
});
const pedidoRemolques = (numero, lineas) => ({
  numero, fecha: '2026-09-01', fechaSalida: '2026-09-08', cliente: { codigo: '000001', nombre: 'TALLERES DE PRUEBA', alias: null },
  lineas: Array.from({ length: lineas }, (_, i) => lineaRemolque(i + 1)),
});
const REMOLQUES = { AR2604414: pedidoRemolques('AR.26.04414', 4), AR2604286: pedidoRemolques('AR.26.04286', 3) };
const sinToldos = (numero) => buildOrderAutofill({ header: { orderCode: numero, customer: 'TALLERES DE PRUEBA' }, lines: [] });
const TOLDOS = {
  AR2604414: sinToldos('AR.26.04414'),
  AR2604286: sinToldos('AR.26.04286'),
  AR2603332: buildOrderAutofill({
    header: { orderCode: 'AR.26.03332', customer: 'CLIENTE DE PRUEBA' },
    lines: [{ lineId: 'a', articleCode: 'ARZUA', articleDescription: 'TOLDO ARZUA PRO', description: 'TOLDO ARZUA PRO', quantity: 1,
      manufacturingOrder: '0299332', comment: 'TOLDO ARZUA DE 337 CM DE FRENTE X 225 CM DE SALIDA' }],
  }),
};
const clave = (numero) => decodeURIComponent(numero).replace(/[^A-Za-z0-9]/g, '').toUpperCase();

const { browser, page, errors } = await openApp();
page.setDefaultTimeout(20000);
await page.route('**/api/orders/*/autofill', (route) => {
  const datos = TOLDOS[clave(route.request().url().split('/').at(-2))];
  return route.fulfill(datos ? { json: datos } : { status: 404, json: { error: 'El pedido no existe en RPSNext.' } });
});
await page.route('**/api/remolques/rps-pedido*', (route) =>
  route.fulfill({ json: { pedido: REMOLQUES[clave(new URL(route.request().url()).searchParams.get('numero'))] ?? null } }));
// Este recorrido prueba RPS: los borradores tienen el suyo (test-borradores-e2e).
await page.route('**/api/borradores/*', (route) => route.fulfill({ json: null }));

const buscador = page.getByRole('textbox', { name: 'Buscar pedido', exact: true });
const toldos = page.locator('.order-header:not(.rem-cabecera)');
const remolques = page.locator('.rem-cabecera');
const elementos = page.locator('.rem-pestana-abrir');
const sinTerminar = page.locator('.sin-terminar');
const seguir = (numero) => sinTerminar.getByRole('button', { name: new RegExp(`^Seguir con ${numero}`) });
// La portada tarda un momento en dejar paso al pedido: sin esperar se comprobaría el editor aún tapado.
const abrirSinTerminar = async (numero) => {
  await seguir(numero).click();
  await page.locator('.order-entry').waitFor({ state: 'hidden' });
};
const dialogo = page.getByRole('alertdialog');
const titulo = (texto) => page.getByRole('heading', { name: texto, exact: true });

try {
  // ── 1. La portada: buscar o empezar uno en blanco ──
  assert.equal(await page.locator('.order-header:visible').count(), 0, 'al entrar todavía no se muestra el editor');
  assert.equal(await page.locator('.order-actions:visible').count(), 0, 'al entrar no se muestran acciones de edición');
  await page.locator('.inicio-tarjeta').first().waitFor();
  const botones = (await page.locator('.workspace-content button:visible').allTextContents()).map((t) => t.trim());
  assert.deepEqual(botones.slice(0, 3), ['Buscar', 'Toldos', 'Remolques'], 'la entrada solo permite buscar o empezar un pedido');
  assert.equal(await sinTerminar.count(), 0, 'sin nada a medias no sale la lista');

  // ── 2. Enter detecta Remolques, y espera a los parámetros para crear los elementos ──
  await page.reload();
  let liberar;
  const retenidos = new Promise((resolve) => {
    void page.route('**/api/remolques/parametros', async (route) => {
      await new Promise((seguirRuta) => { liberar = seguirRuta; resolve(); });
      await route.continue();
    });
  });
  await buscador.fill('AR.26.04414');
  await buscador.press('Enter');
  await Promise.race([retenidos, new Promise((_, no) => setTimeout(() => no(new Error('No se pidió la lectura de parámetros')), 15000))]);
  assert.equal(await elementos.count(), 0, 'espera los parámetros antes de crear elementos');
  liberar();
  await page.unroute('**/api/remolques/parametros');
  await elementos.nth(3).waitFor();
  await titulo('Remolques · AR.26.04414').waitFor();
  console.log('OK: Enter detecta Remolques y trae las cuatro líneas');

  // ── 3. Lo que nadie ha tocado no se queda a medias; lo tocado, sí, y no se pisa sin preguntar ──
  await irAPortada(page);
  assert.equal(await sinTerminar.count(), 0, 'abierto y sin tocar, se vacía al salir');
  await buscador.fill('AR.26.04414');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await elementos.nth(3).waitFor();
  await remolques.getByLabel('Cliente', { exact: true }).fill('OTRO CLIENTE');
  await irAPortada(page);
  await seguir('AR.26.04414').waitFor();
  await buscador.fill('AR.26.04286');
  await buscador.press('Enter');
  await dialogo.getByRole('button', { name: 'Conservar formulario', exact: true }).click();
  await abrirSinTerminar('AR.26.04414');
  assert.equal(await remolques.getByLabel('Pedido', { exact: true }).inputValue(), 'AR.26.04414');
  assert.equal(await elementos.count(), 4);
  console.log('OK: sin tocar se vacía; tocado, otro pedido de Remolques pregunta y cancelar lo conserva');

  // ── 4. Toldos: cancelar conserva el pedido a mano; aceptar trae el de RPS ──
  await irAPortada(page);
  await addAwning(page, 'Arzúa Pro');
  await toldos.getByLabel('Pedido', { exact: true }).fill('AR.26.99811');
  await irAPortada(page);
  await buscador.fill('AR2603332');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await dialogo.getByRole('button', { name: 'Conservar formulario', exact: true }).click();
  await abrirSinTerminar('AR.26.99811');
  assert.equal(await toldos.getByLabel('Pedido', { exact: true }).inputValue(), 'AR.26.99811');
  assert.equal(await page.locator('[data-awning-letter]').count(), 1);
  await irAPortada(page);
  await buscador.fill('AR2603332');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await dialogo.getByRole('button', { name: 'Obtener y rellenar', exact: true }).click();
  await titulo('Toldos · AR2603332').waitFor();
  assert.equal(await toldos.getByLabel('Cliente', { exact: true }).inputValue(), 'CLIENTE DE PRUEBA');
  assert.equal(await page.getByLabel('OF', { exact: true }).inputValue(), '0299332');
  assert.equal(await page.getByLabel('Frente', { exact: true }).inputValue(), '337');
  console.log('OK: Buscar detecta Toldos, cancelar conserva el pedido a mano y aceptar trae el de RPS');

  // ── 5. Un pedido que no existe deja la portada como estaba, y Remolques sigue con lo suyo ──
  await irAPortada(page);
  await buscador.fill('AR.26.99999');
  await buscador.press('Enter');
  await page.getByText('El pedido no existe en RPSNext', { exact: true }).first().waitFor();
  assert.equal(await page.locator('.order-header:visible').count(), 0, 'un pedido inexistente mantiene la entrada sencilla');
  await abrirSinTerminar('AR.26.04414');
  assert.equal(await elementos.count(), 4);
  assert.equal(await remolques.getByLabel('Cliente', { exact: true }).inputValue(), 'OTRO CLIENTE');
  console.log('OK: buscar un pedido inexistente conserva los datos');
  assert.deepEqual(errors.filter((e) => !/^Failed to load resource/.test(e)), [], 'sin errores de consola');
} finally {
  await browser.close();
}
console.log('Buscador de pedidos: OK');
