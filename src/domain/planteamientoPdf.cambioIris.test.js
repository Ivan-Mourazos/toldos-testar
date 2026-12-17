import { describe, expect, test } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildFabricSheetPages, buildOrderPlanteamientoPdf } from './planteamientoPdf.js';
import { getFabricPatternDiagram } from './modelBehavior.js';
import { normalizeOrder } from './validation.js';
import { calculateOrder } from './rules.js';

// Cambio Iris (Iván, 17/12/2026): la hoja de telas dice el cristal y dibuja la ventana como el Iris.
const acrilico = 'ACRILI2170P120|||120|||LONA ACRILICA NEGRA|||ACR';
const awning = (over = {}) => ({
  id: 'ci', of: '0234837', model: 'CAMBIO IRIS', workType: 'FABRIC_ONLY', units: 1, width: 300, projection: 250,
  valanceHeight: 0, rotFabric: 'NO', curtainHasWindow: true, curtainWindowHeight: 140,
  curtainWindowFloorHeight: 60, curtainWindowReference: 'SUELO', irisGlassCurtain: false, cambioIrisNewZip: true, ...over
});
const orderOf = (over, fabric = acrilico) => normalizeOrder({
  orderCode: 'AR2606018', customer: 'PRUEBA', technician: 'IVÁN', orderDate: '2026-12-17', fabric, sameFabric: true, awnings: [awning(over)]
});
const fabricPages = (over, fabric) => {
  const order = orderOf(over, fabric);
  return buildFabricSheetPages({ order, calculation: calculateOrder(order) });
};

async function pdfText(over) {
  const order = orderOf(over);
  const buffer = await buildOrderPlanteamientoPdf({ order, calculation: calculateOrder(order), htmlStructure: false, htmlFabric: false });
  const loading = getDocument({ data: new Uint8Array(buffer) });
  const document = await loading.promise;
  const texts = [];
  for (let n = 1; n <= document.numPages; n += 1) {
    const { items } = await (await document.getPage(n)).getTextContent();
    texts.push(items.map((item) => item.str).join(' '));
  }
  await loading.destroy();
  return texts.join(' ');
}

describe('hoja de telas del Cambio Iris', () => {
  test('con ventana usa el dibujo del Iris; sin ventana, el de un cambio de tela', () => {
    expect(getFabricPatternDiagram(awning())).toBe('IRIS');
    expect(getFabricPatternDiagram(awning({ curtainHasWindow: false }))).toBe('GENERAL');
    expect(getFabricPatternDiagram(awning({ irisGlassCurtain: true, curtainHasWindow: false }))).toBe('GENERAL');
  });

  test('con ventana: el PDF rotula la ventana sobre la caída del pedido y no dice hueco', async () => {
    const text = await pdfText();
    expect(text).toContain('CAMBIO IRIS');
    expect(text).toMatch(/CAÍDA\s+250/);
    expect(text).not.toMatch(/HUECO\s+250/);
  });

  test('ventana hasta arriba: se conserva al normalizar y el PDF rotula el alto calculado', async () => {
    const patch = { curtainWindowToTop: true, curtainWindowFloorHeight: 90, curtainWindowReference: 'TUBO DE CARGA' };
    expect(orderOf(patch).awnings[0].curtainWindowToTop).toBe(true);
    expect(await pdfText(patch)).toMatch(/ALTO VENTANA\s+160\s+·\s+HASTA ARRIBA/);
  });

  test('todo cristal: el total son piezas de cristal', () => {
    const [page] = fabricPages({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisZipColor: 'GRIS' }, '');
    expect(page.datos.material).toBe('CRISTAL ESTABILIZADO');
    expect(page.total.label).toContain('CRISESTP140350C');
    expect(page.total.amount).toBe('3 PIEZAS');
  });
});
