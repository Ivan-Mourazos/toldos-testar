import { describe, expect, test } from 'vitest';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildFabricSheetPages, buildOrderPlanteamientoPdf, buildStructureDiagramBoxPdf, buildStructureSheetPages, IRIS_STRUCTURE_DIAGRAM_BOX } from './planteamientoPdf.js';
import { normalizeOrder } from './validation.js';
import { calculateOrder } from './rules.js';
import { fakeSheets, pageTexts } from './pdfTestHelpers.js';

// Iván, 08/10/2026: el dibujo del escuadrado de la tarjeta es el del planteamiento, para que el
// taller vea cómo queda el toldo en el hueco sin dibujarlo en CAD.
async function pdfText(awning, options = {}) {
  const order = normalizeOrder({
    orderCode: 'AR2609999', customer: 'PRUEBA', technician: 'IVÁN', sameFabric: true, structureColor: 'BLANCO',
    fabric: 'ACRILI2170P120|||120|||LONA ACRILICA NEGRA|||ACR', awnings: [awning]
  });
  const calculation = calculateOrder(order);
  const buffer = await buildOrderPlanteamientoPdf({ order, calculation, htmlStructure: false, htmlFabric: false, ...options });
  const loading = getDocument({ data: new Uint8Array(buffer) });
  const document = await loading.promise;
  const texts = [];
  let structureItems = [];
  for (let n = 1; n <= document.numPages; n += 1) {
    const page = await document.getPage(n);
    const { items } = await page.getTextContent();
    if (n === 1) structureItems = items;
    texts.push(items.map((item) => item.str).join(' '));
  }
  await loading.destroy();
  return { text: texts.join(' '), pages: texts, structureItems, calculation: calculation.ofs[0].calculation };
}

const base = {
  id: 'a', of: '0239999', model: 'IRIS', units: 1, submodel: 'IRIS 130 CON COFRE', irisGuideType: 'ESTÁNDAR',
  irisGuideFixing: 'PARED', irisBoxShape: 'REDONDO', device: 'MOTOR', machineSide: 'M.F.DER', placement: 'FRONTAL',
  structureColor: 'BLANCO', curtainHasWindow: false, rotFabric: 'NO'
};

describe('dibujo del escuadrado del Iris en el planteamiento', () => {
  test('ventanas con distinto alto o referencia no comparten un croquis acotado', () => {
    const awning = { ...base, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250,
      curtainHasWindow: true, curtainWindowHeight: 140, curtainWindowFloorHeight: 60 };
    const order = normalizeOrder({ awnings: [awning, { ...awning, id: 'b', curtainWindowHeight: 100 },
      { ...awning, id: 'c', curtainWindowReference: 'TUBO DE CARGA' }] });
    expect(buildFabricSheetPages({ order, calculation: calculateOrder(order) })).toHaveLength(3);
  });

  test('la ventana ocupa todo el ancho y lleva sus dos cotas en estructura y telas', async () => {
    const { pages } = await pdfText({ ...base, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250,
      curtainHasWindow: true, curtainWindowHeight: 100.5, curtainWindowFloorHeight: 60.5 });
    expect(pages).toHaveLength(2);
    for (const page of pages) {
      expect(page).toContain('VENTANA DE BORDE A BORDE');
      expect(page).toContain('ALTO VENTANA 100,5');
      expect(page).toContain('SUELO-VENTANA 60,5');
      expect(page).toContain('CRISTAL');
      expect(page).toContain('LONA');
      expect(page).not.toContain('ESQ. VENTANA');
    }
  });

  test('el escuadrado también sale en la misma página de estructura, sin añadir páginas', async () => {
    const { pages } = await pdfText({ ...base, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250 });
    expect(pages).toHaveLength(2);
    for (const page of pages) {
      expect(page).toContain('TOLDO 300 × 250');
      expect(page).toContain('GUÍAS ZIP');
      expect(page).not.toContain('COMPROBAR DIAGONALES');
    }
    expect(pages[0]).toContain('Toldo A · Estructura');
  });

  test('solo IRIS reserva el recuadro en los datos de la estructura HTML, también al filtrar por toldo', () => {
    const order = normalizeOrder({ awnings: [
      { ...base, id: 'otro', model: 'ARZUA PRO', width: 300, projection: 250 },
      { ...base, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250 }
    ] });
    const calculation = calculateOrder(order);
    const sheets = buildStructureSheetPages({ order, calculation });
    expect(sheets[0].diagramBox).toBeUndefined();
    expect(sheets[1].diagramBox).toEqual({ x: 417.28, y: 245, width: 164, height: 150.53 });
    expect(buildStructureSheetPages({ order, calculation, onlyAwningId: 'a' })).toEqual([{ ...sheets[1], structureIndex: 0 }]);
  });

  test('el servidor encaja el escuadrado sobre la estructura HTML del toldo seleccionado', async () => {
    const order = normalizeOrder({ awnings: [
      { ...base, id: 'otro', model: 'ARZUA PRO', width: 300, projection: 250 },
      { ...base, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250 }
    ] });
    const calculation = calculateOrder(order);
    const pages = await pageTexts(await buildOrderPlanteamientoPdf({ order, calculation, onlyAwningId: 'a', renderSheets: fakeSheets() }));
    expect(pages).toHaveLength(2);
    expect(pages[0]).toContain('HOJA ESTRUCTURA');
    expect(pages[0]).toContain('TOLDO 300 × 250');
    expect(pages[1]).toContain('TOLDO 300 × 250');
  });

  test('si falla HTML, la estructura de reserva conserva el dibujo y las notas cortas en la misma hoja', async () => {
    const { pages } = await pdfText({ ...base, irisAssumeSquare: true, irisFrontTop: 253.5, irisExitLeft: 220,
      irisGlassCurtain: true, motorPower: 'SOLAR 15/12', structureNotes: 'COMPROBAR ANCLAJE EN OBRA' }, {
      htmlStructure: true, htmlFabric: true,
      renderSheets: async () => { throw new Error('Impresora no disponible'); }
    });
    expect(pages[0]).toContain('TOLDO 253,5 × 220');
    expect(pages[0]).toContain('COMPROBAR ANCLAJE EN OBRA');
    expect(pages).toHaveLength(2);
    expect(pages[1]).toContain('PLANTEAMIENTO DE TELAS');
  });

  test.each([2, 3, 5, 10])('la reserva reparte %i líneas de notas del pedido AR2604748', async (lineas) => {
    const notas = Array.from({ length: lineas }, (_, i) => `NOTA DE TALLER ${i + 1}`).join('\n');
    const { pages, structureItems } = await pdfText({ ...base, submodel: 'IRIS 110 CON COFRE', irisAssumeSquare: true,
      irisFrontTop: 253.5, irisExitLeft: 220, irisGlassCurtain: true, motorPower: 'SOLAR 15/12', structureNotes: notas });
    expect(pages[0]).not.toContain('SISTEMA DE ANCLAJE');
    expect(pages[0]).toContain('NOTA DE TALLER 1');
    const superior = structureItems.find(item => item.str === 'PERFIL COFRE SUPERIOR');
    const inferior = structureItems.find(item => item.str === 'PERFIL COFRE INFERIOR');
    expect(superior.transform[5] - inferior.transform[5]).toBeGreaterThanOrEqual(7.99);
    expect(superior.height).toBeGreaterThanOrEqual(5.4);
    for (let i = 1; i <= lineas; i++) expect(pages.join(' ')).toContain(`NOTA DE TALLER ${i}`);
    // Los comentarios de 9 pt con filetes ocupan más que el antiguo texto corrido de 6,5 pt.
    if (lineas <= 3) {
      expect(pages).toHaveLength(2);
      expect(pages[0]).toContain(`NOTA DE TALLER ${lineas}`);
    } else {
      expect(pages).toHaveLength(3);
      expect(pages[1]).toContain('Observaciones (continuación)');
      expect(pages[1]).toContain(`NOTA DE TALLER ${lineas}`);
    }
  });

  test.each(['IRIS', 'ARZUA PRO'])('%s omite solo los anclajes sin indicar en HTML y reserva', async (model) => {
    for (const anchoring of [null, { name: 'NO INDICADO', reference: 'ANCLA', units: 1 }, { name: 'QUÍMICO', reference: '', units: 1 }, { name: 'QUÍMICO', reference: 'ANCLA', units: 1 }]) {
      const order = normalizeOrder({ structureColor: 'BLANCO', sameFabric: true, fabric: 'ACRILI2170P120|||120|||LONA NEGRA|||ACR',
        awnings: [{ ...base, model, width: 300, projection: 250, armCount: 2, tubeLoad: 'TUBO DE CARGA EVO 80', sensor: 'SIN SENSOR', valanceHeight: 0, valanceCurve: 'RECTA', rotValance: 'NO', irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250 }] });
      const calculation = calculateOrder(order);
      calculation.ofs[0].despiece.anchoring = anchoring;
      const indicado = anchoring?.name === 'QUÍMICO' && Boolean(anchoring.reference);
      expect(Boolean(buildStructureSheetPages({ order, calculation })[0].anchoring)).toBe(indicado);
      const pages = await pageTexts(await buildOrderPlanteamientoPdf({ order, calculation, htmlStructure: false, htmlFabric: false }));
      expect(pages[0].includes('SISTEMA DE ANCLAJE')).toBe(indicado);
    }
  });

  test('el dibujo acompaña las páginas de despiece HTML y respeta las de continuación', async () => {
    const order = normalizeOrder({ awnings: [{ ...base, irisGlassCurtain: true, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250 }] });
    const calculation = calculateOrder(order);
    const row = calculation.ofs[0].despiece.rows[0];
    calculation.ofs[0].despiece.rows = Array.from({ length: 30 }, (_, i) => ({ ...row, num: i + 1 }));
    const pages = await pageTexts(await buildOrderPlanteamientoPdf({ order, calculation, renderSheets: fakeSheets([3, 1]) }));
    expect(pages).toHaveLength(4);
    expect(pages[0]).toContain('TOLDO 300 × 250');
    expect(pages[1]).toContain('TOLDO 300 × 250');
    expect(pages[2]).not.toContain('FRENTE SUPERIOR');
    expect(pages[3]).toContain('TOLDO 300 × 250');
  });

  test('el CAD de referencia: toldo, corte de cada guía con su hueco, desfases y exagerado', async () => {
    const { text, calculation } = await pdfText({
      ...base, irisAssumeSquare: false, reglasModificadas: true,
      irisFrontTop: 355, irisFrontBottom: 350, irisExitLeft: 400, irisExitRight: 405, irisDiagonal1: 533.1, irisDiagonal2: 537
    });
    expect(text).toContain('TOLDO 350,1 × 400');
    expect(text).toContain(`MFI · CORTE ${String(calculation.guideLeftLength).replace('.', ',')}`);
    expect(text).toContain('HUECO 400');
    expect(text).toContain(`MFD · CORTE ${String(calculation.guideRightLength).replace('.', ',')}`);
    expect(text).toContain('HUECO 405');
    expect(text).toContain('D1 533,1');
    expect(text).toContain('2,6 CM');
    expect(text).toMatch(/DESFASES EXAGERADOS ×\d+/);
    expect(text).not.toContain('COMPROBAR DIAGONALES');
  });

  test('escuadrado: el rectángulo, sin desfases ni exagerado', async () => {
    const { text } = await pdfText({ ...base, irisAssumeSquare: true, irisFrontTop: 300, irisExitLeft: 250 });
    expect(text).toContain('TOLDO 300 × 250');
    expect(text).not.toMatch(/DESFASES EXAGERADOS/);
  });

  // Casos reales de AR2605907: M (75,1 × 208 estrecho), F (145,2 × 153,5 ancho) y Z (desfases altos).
  const irisEstructura = async (over, parameters) => {
    const awning = {
      ...base, submodel: 'IRIS 110 CON COFRE', machineSide: 'M.F.IZQ', placement: 'ENTRE PAREDES',
      structureColor: 'Rojo vino brillo 3005', irisAssumeSquare: false, ...over
    };
    const order = normalizeOrder({
      orderCode: 'AR2605907', customer: 'PRUEBA', technician: 'IVÁN', sameFabric: true,
      structureColor: awning.structureColor,
      fabric: 'PRE602OVAINP267|||267|||LONA SOLTIS 622 OPACO|||PLASTICA (LONA)',
      awnings: [awning],
      ...(parameters ? { parameters: { iris: parameters } } : {})
    });
    const calc = calculateOrder(order).ofs[0].calculation;
    const buffer = await buildStructureDiagramBoxPdf({ awning: order.awnings[0], calculation: calc, parameters });
    const loading = getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loading.promise;
    try {
      const page = await pdf.getPage(1);
      const items = (await page.getTextContent()).items.filter((item) => item.str?.trim());
      const boxOf = (item) => {
        const [a, b, c, d, e, f] = item.transform;
        const along = Math.hypot(a, b);
        const across = Math.hypot(c, d);
        const corners = [0, item.width].flatMap((width) => [0, item.height].map((height) => [
          e + (a / along) * width + (c / across) * height,
          page.view[3] - (f + (b / along) * width + (d / across) * height)
        ]));
        return {
          left: Math.min(...corners.map((p) => p[0])),
          right: Math.max(...corners.map((p) => p[0])),
          top: Math.min(...corners.map((p) => p[1])),
          bottom: Math.max(...corners.map((p) => p[1]))
        };
      };
      // Asocia a cada bloque de texto el último color de relleno activo en la lista de operadores.
      const operators = await page.getOperatorList();
      const textColors = [];
      let currentFill = '';
      for (let i = 0; i < operators.fnArray.length; i += 1) {
        const op = operators.fnArray[i];
        if (op === OPS.setFillRGBColor) currentFill = operators.argsArray[i][0];
        if (op === OPS.showText || op === OPS.showSpacedText) textColors.push(currentFill);
      }
      return { items, boxOf, textColors, calc };
    } finally {
      await loading.destroy();
    }
  };

  const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  const toldoM = {
    irisFrontTop: 76.9, irisFrontBottom: 78, irisExitLeft: 208, irisExitRight: 208.1,
    irisDiagonal1: 221.5, irisDiagonal2: 221.5
  };
  const toldoF = {
    irisFrontTop: 147.2, irisFrontBottom: 148, irisExitLeft: 153.5, irisExitRight: 153.6,
    irisDiagonal1: 212, irisDiagonal2: 212
  };
  const toldoZ = {
    irisFrontTop: 78.8, irisFrontBottom: 77, irisExitLeft: 209.3, irisExitRight: 208.9,
    irisDiagonal1: 222, irisDiagonal2: 222.5
  };

  test.each([
    ['M estrecho (75,1 × 208)', toldoM],
    ['F ancho (145,2 × 153,5)', toldoF],
    ['Z estrecho con desfases altos (72 × 208,9)', toldoZ]
  ])('estructura IRIS %s: ningún texto sale de la caja ni se solapa', async (_label, measures) => {
    const { items, boxOf } = await irisEstructura(measures);
    const boxes = items.map((item) => ({ str: item.str, box: boxOf(item) }));
    for (const { str, box } of boxes) {
      expect(box.left, `${str} margen izq.`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${str} margen der.`).toBeLessThanOrEqual(IRIS_STRUCTURE_DIAGRAM_BOX.width);
      expect(box.top, `${str} margen sup.`).toBeGreaterThanOrEqual(0);
      expect(box.bottom, `${str} margen inf.`).toBeLessThanOrEqual(IRIS_STRUCTURE_DIAGRAM_BOX.height);
    }
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        expect(
          intersects(boxes[i].box, boxes[j].box),
          `solapamiento entre "${boxes[i].str}" y "${boxes[j].str}"`
        ).toBe(false);
      }
    }
    expect(items.some((item) => item.str.includes('COMPROBAR DIAGONALES'))).toBe(false);
  });

  test('toldo M estrecho: rótulo TOLDO girado −90° en una línea, guías en 2 líneas, desfases hacia fuera y diagonales bajo el frente inferior', async () => {
    const { items, boxOf } = await irisEstructura(toldoM);
    const title = items.find((item) => item.str === 'TOLDO 75,1 × 208');
    expect(title).toBeDefined();
    expect(Math.abs(title.transform[1])).toBeGreaterThan(Math.abs(title.transform[0]));

    const mfi = items.find((item) => item.str === 'MFI · CORTE 195,8');
    const mfd = items.find((item) => item.str === 'MFD · CORTE 195,9');
    const frenteInf = items.find((item) => item.str === 'FRENTE INFERIOR 78');
    const diag = items.find((item) => item.str === 'D1 221,5 · D2 221,5');
    const slackIzq = items.find((item) => item.str === '0,8 CM');
    const slackDer = items.find((item) => item.str === '1 CM');
    expect([mfi, mfd, frenteInf, diag, slackIzq, slackDer].every(Boolean)).toBe(true);
    expect(items.some((item) => item.str === 'HUECO 208')).toBe(true);
    expect(items.some((item) => item.str === 'HUECO 208,1')).toBe(true);

    // Las cotas de guía acaban por encima del frente inferior y las diagonales van debajo.
    expect(boxOf(mfi).bottom).toBeLessThan(boxOf(frenteInf).top);
    expect(boxOf(mfd).bottom).toBeLessThan(boxOf(frenteInf).top);
    expect(boxOf(diag).top).toBeGreaterThan(boxOf(frenteInf).bottom);
    // Desfases anclados hacia fuera, bien separados.
    expect(boxOf(slackIzq).right).toBeLessThan(boxOf(slackDer).left - 15);
  });

  test('toldo F ancho: rótulo TOLDO horizontal y diagonales D1/D2 dentro del paño', async () => {
    const { items, boxOf } = await irisEstructura(toldoF);
    const toldo = items.find((item) => item.str === 'TOLDO');
    const medidas = items.find((item) => item.str === '145,2 × 153,5');
    const d1 = items.find((item) => item.str === 'D1 212');
    const d2 = items.find((item) => item.str === 'D2 212');
    expect([toldo, medidas, d1, d2].every(Boolean)).toBe(true);
    expect(Math.abs(toldo.transform[0])).toBeGreaterThan(Math.abs(toldo.transform[1]));
    expect(boxOf(d2).right).toBeLessThan(boxOf(d1).left);
  });

  test('desfases abajo: color por umbral de normalizeIrisParameters (gris, ámbar, rojo)', async () => {
    const colorOf = async (measures, target, parameters) => {
      const { items, textColors } = await irisEstructura(measures, parameters);
      const index = items.findIndex((item) => item.str === target);
      expect(index, target).toBeGreaterThanOrEqual(0);
      return textColors[index];
    };
    // Umbrales por defecto: 1,5 cm (compensadora) y 2,5 cm (máximo).
    expect(await colorOf(toldoM, '0,8 CM')).toBe('#56635f');
    expect(await colorOf(toldoM, '1 CM')).toBe('#56635f');
    expect(await colorOf(toldoZ, '2,2 CM')).toBe('#b45309');
    expect(await colorOf(toldoZ, '4,6 CM')).toBe('#7a1d16');
    // Umbrales personalizados: 0,8 pasa a ámbar y 1,0 a rojo.
    expect(await colorOf(toldoM, '0,8 CM', { compensatorNeededCm: 0.5, compensatorMaxCm: 0.9 })).toBe('#b45309');
    expect(await colorOf(toldoM, '1 CM', { compensatorNeededCm: 0.5, compensatorMaxCm: 0.9 })).toBe('#7a1d16');
  });
});
