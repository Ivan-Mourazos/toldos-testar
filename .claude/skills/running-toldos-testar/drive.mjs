// Ayudas de Playwright para la instancia aislada de 4310 (ver SKILL.md).
import { chromium } from 'playwright';

export const BASE_URL = process.env.TOLDOS_ISOLATED_URL || 'http://127.0.0.1:4310';

// Quién usa el navegador (localStorage «toldos-testar-usuario», en mayúsculas). Se pone
// antes de la primera navegación para que no salga «¿Quién eres?»; con { user: null }
// no se pone y el diálogo aparece (para capturarlo).
export const DEFAULT_USER = 'IVÁN';

// Sin RPS ni carpeta de planos, la aislada contesta con error a estas consultas: no es un fallo de la web.
const SIN_RPS = /\/api\/(cmt\/planos(?:\/[^?]*)?|catalog\/fabrics\/stock|puertas\/rps-pedido|orders\/[^/]+\/ofs)(\?|$)/;

export async function openApp(viewport = { width: 1600, height: 1000 }, { user = DEFAULT_USER, launchArgs = [] } = {}) {
  const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
  if (!health.simulationMode || health.fileWritesEnabled) {
    throw new Error(`La instancia de 4310 no está aislada: ${JSON.stringify(health)}`);
  }
  const browser = await chromium.launch({ headless: true, args: launchArgs });
  // Con contexto propio: @axe-core/playwright no admite páginas creadas con browser.newPage().
  const context = await browser.newContext({ viewport });
  if (user) await context.addInitScript((name) => localStorage.setItem('toldos-testar-usuario', name), user);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !(/status of (400|409|503)/.test(m.text()) && SIN_RPS.test(m.location().url))) errors.push(m.text()); });
  await page.goto(BASE_URL);
  if (user) await page.getByRole('button', { name: 'Nuevo pedido', exact: true }).waitFor();
  else await page.getByRole('dialog').first().waitFor();
  return { browser, page, errors };
}

// La portada de Nuevo pedido, desde donde se esté: otra pestaña, un pedido abierto o la propia portada.
export async function irAPortada(page) {
  const portada = page.locator('.order-entry');
  if (await portada.isVisible()) return;
  const volver = page.getByRole('button', { name: 'Buscar otro pedido', exact: true });
  if (!(await volver.isVisible())) await page.getByRole('button', { name: 'Nuevo pedido', exact: true }).click();
  await portada.or(volver).first().waitFor();
  if (await volver.isVisible()) await volver.click();
  await portada.waitFor();
}

// Empezar un pedido en blanco: la categoría («Toldos», «Remolques»…) y dentro el modelo, que ya
// queda añadido como primer elemento.
export async function empezarPedido(page, categoria, modelo) {
  await irAPortada(page);
  const panel = page.getByRole('region', { name: `Modelos de ${categoria}`, exact: true });
  if (!(await panel.isVisible())) await page.locator('.inicio-tarjetas').getByRole('button', { name: categoria, exact: true }).click();
  await panel.getByRole('button', { name: modelo, exact: true }).click();
  await page.locator('.order-entry').waitFor({ state: 'detached' });
}

// Seguir uno de «Sin terminar». La portada tarda un momento en dejar paso al pedido: sin esperar se
// leería el editor aún tapado.
export async function seguirPedido(page, numero) {
  await irAPortada(page);
  await page.locator('.sin-terminar').getByRole('button', { name: new RegExp(`^Seguir con ${numero}`) }).click();
  await page.locator('.order-entry').waitFor({ state: 'hidden' });
}

export async function addAwning(page, modelName) {
  if (await page.locator('.order-entry').isVisible()) {
    await empezarPedido(page, 'Toldos', modelName);
    return;
  }
  await page.getByRole('button', { name: /Añadir toldo/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${modelName}`) }).first().click();
}

// Buscar empieza en la entrada sencilla; el editor se abre con el tipo que traiga RPS.
export async function buscarPedido(page, numero) {
  await irAPortada(page);
  await page.getByRole('textbox', { name: 'Buscar pedido', exact: true }).fill(numero);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
}

// SelectField: combobox con nombre de etiqueta; las opciones muestran la
// etiqueta legible, no el valor guardado en mayúsculas.
export async function pick(page, label, option, scope = page.locator('.awning-grid')) {
  await scope.getByRole('combobox', { name: label, exact: true }).first().click();
  const name = option instanceof RegExp ? option : new RegExp(`^${option}$`, 'i');
  await page.getByRole('option', { name }).first().click();
}

export async function segment(page, group, option) {
  await page.getByRole('group', { name: group }).getByRole('button', { name: option, exact: true }).first().click();
}

export async function chooseFabric(page, query) {
  const input = page.getByRole('combobox', { name: 'Referencia', exact: true });
  await input.fill(query);
  await page.getByRole('option').first().waitFor();
  await page.getByRole('option').first().click();
}

// Caso de aceptación de docs/rps-arzua-evidence.md.
export async function fillArzuaAR2603332(page) {
  await page.getByLabel('Pedido', { exact: true }).fill('AR2603332');
  await page.getByLabel('OF', { exact: true }).fill('0230194');
  await page.getByLabel('Frente', { exact: true }).fill('337');
  await pick(page, 'Salida', '225');
  await page.getByLabel('Bamba (cm)', { exact: true }).fill('30');
  await segment(page, 'Nº de brazos', '2');
  await segment(page, 'Tubo de carga', 'Evo 80');
  await pick(page, 'Lacado', /^blanco/i);
  await pick(page, 'Dispositivo', 'Motor');
  await pick(page, 'Sensor', 'Sin sensor');
  await pick(page, 'Posición motor', 'M.F. derecha');
  await pick(page, 'Colocación', 'Frontal');
  await chooseFabric(page, 'ACRILI2018');
  await pick(page, 'Curva bamba', 'Recta');
  await segment(page, 'Rotulación tela', 'No');
  await segment(page, 'Rotulación bamba', 'No');
}

export async function empezarPuerta(page, tipo = 'Enrollable') {
  await irAPortada(page);
  await page.locator('.inicio-tarjetas').getByRole('button', { name: 'Puertas' }).click();
  const panel = page.getByRole('region', { name: 'Modelos de Puertas' });
  await panel.getByRole('button', { name: 'Portanova', exact: true }).click();
  await panel.getByRole('button', { name: tipo, exact: true }).click();
  await page.locator('.order-entry').waitFor({ state: 'hidden' });
  await page.locator('.puerta-config').waitFor();
}

export const partePuerta = (page, name) => page.getByRole('tab', { name, exact: true }).click();

// Las muestras y el cálculo están en cm. La pantalla pide las medidas en mm.
export async function campoPuerta(page, nombre, valor) {
  const campo = page.getByLabel(nombre, { exact: true });
  const medida = nombre.includes('(mm');
  await campo.fill(medida ? String(valor).split(';').map(n => Number(n) * 10).join('; ') : String(valor));
  await campo.blur();
}

export async function cortePuerta(page) {
  await page.getByRole('button', { name: 'Corte', exact: true }).click();
  const recalcular = page.getByRole('button', { name: 'Recalcular corte', exact: true });
  const respuesta = page.waitForResponse(r => r.url().endsWith('/api/puertas/corte/vista-previa') && r.request().method() === 'POST');
  await recalcular.click();
  const r = await respuesta;
  if (!r.ok()) throw new Error(await r.text());
  await page.locator('.puerta-corte-resumen svg[role=img]').first().waitFor();
  return r.json();
}
