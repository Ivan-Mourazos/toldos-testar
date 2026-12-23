import { getMissingFields } from './awningCompleteness.js';
import { buildReviewSheetEntries } from './reviewSheetEntries.js';
import { piezasCortina } from './corteLona/cortina.js';
import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';
import { normalizeOrder } from './validation.js';
import { buildPlanteamientoPlan, curtainWindowStructureMeasures, buildCurtainDiagramSpec, buildOrderPlanteamientoPdf, resolveCurtainVelcroHeight } from './planteamientoPdf.js';
import { configuredCurtainVelcroHeight, defaultCurtainVelcroHeight, formatCurtainVelcroLabel, formatVelcroLabel } from './curtainConfiguration.js';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const fabric = 'ACRILI2170P120|||120|||LONA ACRILICA NEGRA|||ACR';
function payload(model, patch = {}) {
  return {
    orderCode: 'AR-CORTINA', customer: 'PRUEBA', technician: 'IVÁN', fabric, structureColor: 'BLANCO',
    awnings: [{
      id: 'a', of: '0232626', model, workType: model === 'CORTINA' ? 'FULL_AWNING' : 'FABRIC_ONLY',
      units: 1, width: 200, projection: 275, valanceHeight: 0,
      device: 'MAQ. INTERIOR', crankHeight: 170, machineSide: 'M.F.DER', placement: 'TECHO',
      rotFabric: 'NO', rotValance: 'NO', valanceCurve: 'RECTA', remate: 'COMO TELA',
      curtainHasWindow: false, curtainFinish: 'NORMAL', curtainBottomFinish: 'TUBO DE CARGA',
      curtainWindowReference: 'SUELO', curtainFabricAdjustment: 'NINGUNO', curtainFabricAdjustmentCm: 0,
      ...patch
    }]
  };
}
function calc(model, patch = {}) {
  const result = calculateOrder(payload(model, patch));
  expect(result.ofs[0].calculation.valid).toBe(true);
  return result.ofs[0].calculation;
}

describe.each(['CORTINA', 'CAMBIO CORTINA'])('%s · configuraciones independientes (Iván, 02/10/2026)', (model) => {
  test('suma 40 sin descontar 18 por defecto', () => {
    expect(calc(model).fabricDrop).toBe(315);
  });
  test.each(['NORMAL', 'VELCRO'])('laterales %s con ET abajo suman 10 más', (curtainFinish) => {
    expect(calc(model, { curtainFinish, curtainBottomFinish: 'ET' }).fabricDrop).toBe(325);
  });
  test('la bamba de la misma tela suma su medida y 5; ET sigue sumando 10', () => {
    expect(calc(model, { valanceHeight: 20 }).fabricDrop).toBe(340);
    expect(calc(model, { valanceHeight: 20, curtainBottomFinish: 'ET' }).fabricDrop).toBe(350);
  });
  test('una bamba de otra tela se corta aparte con 5 de remate', () => {
    const result = calc(model, { valanceHeight: 20, valanceFabric: 'ACRILI2018P120|||120|||LONA AZUL|||ACR' });
    expect(result.fabricDrop).toBe(315);
    expect(result.valanceDrop ?? result.valanceFabricDrop).toBe(25);
  });
  test.each([
    ['TUBO DE CARGA', 0, 297], ['ET', 0, 304], ['PERSONALIZADO', -23, 292], ['PERSONALIZADO', 12.5, 327.5]
  ])('ajuste %s %s se aplica sin candado', (curtainFabricAdjustment, curtainFabricAdjustmentCm, expected) => {
    expect(calc(model, { curtainFabricAdjustment, curtainFabricAdjustmentCm }).fabricDrop).toBe(expected);
  });
  test('salida del toldo sustituye a salida ventana y la cota no afecta a la tela', () => {
    const patch = { curtainHasWindow: true, curtainWindowCorner: 15, curtainWindowHeight: 137, curtainWindowFloorHeight: 70 };
    expect(calc(model, patch).fabricDrop).toBe(315);
    expect(calc(model, { ...patch, curtainWindowReference: 'TUBO DE CARGA', curtainWindowExit: 999 }).fabricDrop).toBe(315);
  });
  test('el dibujo lleva velcro lateral y ET inferior a la vez', () => {
    const awning = normalizeOrder(payload(model, { curtainFinish: 'VELCRO', curtainBottomFinish: 'ET' })).awnings[0];
    expect(buildCurtainDiagramSpec('CORTINA-VELCRO', awning)).toMatchObject({ finish: 'VELCRO', bottomFinish: 'ET' });
  });
  test('la configuración y el ajuste con signo sobreviven a normalizar dos veces', () => {
    const order = normalizeOrder(payload(model, { curtainFinish: 'VELCRO', curtainBottomFinish: 'ET', curtainFabricAdjustment: 'PERSONALIZADO', curtainFabricAdjustmentCm: -23, curtainWindowReference: 'TUBO DE CARGA' }));
    expect(normalizeOrder(order).awnings[0]).toMatchObject({ curtainFinish: 'VELCRO', curtainBottomFinish: 'ET', curtainFabricAdjustment: 'PERSONALIZADO', curtainFabricAdjustmentCm: -23, curtainWindowReference: 'TUBO DE CARGA' });
  });
  test('el velcro por defecto es suave blanco de 5 por derecho con altura Q-CO06 y permite elegir tipo, cara, color, ancho y alto', () => {
    const porDefecto = normalizeOrder(payload(model, { curtainFinish: 'VELCRO' })).awnings[0];
    expect(porDefecto).toMatchObject({
      curtainVelcroType: 'SUAVE',
      curtainVelcroSide: 'POR DERECHO',
      curtainVelcroColor: 'BLANCO',
      curtainVelcroWidth: 5,
      curtainVelcroHeight: null
    });
    expect(defaultCurtainVelcroHeight(porDefecto)).toBe(283);
    expect(configuredCurtainVelcroHeight(porDefecto)).toBe(283);
    expect(formatCurtainVelcroLabel(porDefecto)).toBe('VELCRO SUAVE (5) BLANCO POR DERECHO');

    const elegido = normalizeOrder(payload(model, {
      curtainFinish: 'VELCRO',
      curtainVelcroType: 'BRAVO',
      curtainVelcroSide: 'POR REVÉS',
      curtainVelcroColor: 'NEGRO',
      curtainVelcroWidth: 4,
      curtainVelcroHeight: 240
    })).awnings[0];
    expect(elegido).toMatchObject({
      curtainVelcroType: 'BRAVO',
      curtainVelcroSide: 'POR REVÉS',
      curtainVelcroColor: 'NEGRO',
      curtainVelcroWidth: 4,
      curtainVelcroHeight: 240
    });
    expect(defaultCurtainVelcroHeight(elegido)).toBe(283);
    expect(configuredCurtainVelcroHeight(elegido)).toBe(240);
    expect(resolveCurtainVelcroHeight(elegido)).toBe(240);
    expect(formatCurtainVelcroLabel(elegido)).toBe('VELCRO BRAVO (4) NEGRO POR REVÉS');
    expect(formatVelcroLabel({ tipo: 'BRAVO', ancho: 5, color: 'BLANCO', lado: 'POR REVÉS', alCorte: true })).toBe('VELCRO BRAVO (5) BLANCO AL CORTE REVÉS');
  });
});

test('un antiguo Tubo se interpreta como laterales normales y ET abajo', () => {
  const old = payload('CORTINA', { curtainFinish: 'TUBO' });
  delete old.awnings[0].curtainBottomFinish;
  expect(normalizeOrder(old).awnings[0]).toMatchObject({ curtainFinish: 'NORMAL', curtainBottomFinish: 'ET' });
});

test.each(['CORTINA', 'CAMBIO CORTINA'])('%s rechaza un ajuste vacío o una salida de tela que no sea positiva', (model) => {
  for (const curtainFabricAdjustmentCm of [null, -315, -500]) {
    const result = calculateOrder(payload(model, { curtainFabricAdjustment: 'PERSONALIZADO', curtainFabricAdjustmentCm }));
    expect(result.ofs[0].calculation.valid).toBe(false);
    expect(result.ofs[0].materials).toEqual([]);
  }
});

test.each(['NINGUNO', 'TUBO DE CARGA', 'ET', 'PERSONALIZADO'])('la cota a suelo es 52 y a tubo 70, independiente del ajuste %s', async (curtainFabricAdjustment) => {
  for (const [curtainWindowReference, measure] of [['SUELO', '52'], ['TUBO DE CARGA', '70']]) {
    const order = payload('CORTINA', {
      curtainHasWindow: true, curtainFinish: 'VELCRO', curtainBottomFinish: 'ET',
      curtainWindowCorner: 15, curtainWindowHeight: 137, curtainWindowFloorHeight: 70,
      curtainWindowReference, curtainFabricAdjustment, curtainFabricAdjustmentCm: 7
    });
    const result = calculateOrder(order);
    const bytes = await buildOrderPlanteamientoPdf({ order: normalizeOrder(order), calculation: result });
    const loading = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
    const pdf = await loading.promise;
    const texts = [];
    for (let n = 1; n <= pdf.numPages; n++) texts.push(...(await (await pdf.getPage(n)).getTextContent()).items.map((item) => item.str));
    await loading.destroy?.();
    expect(texts).toContain(measure);
    expect(texts.some((text) => text.includes('E.T.'))).toBe(true);
  }
});

const otro = { curtainEtTube: 'Otro', curtainEtName: '60×40', curtainEtIncreaseCm: 16, curtainEtMarkCm: 27 };
test.each([['Ø30', 10, 18], ['Ø40', 12, 21], ['Ø45', 13, 22.5], ['Ø50', 14, 24], ['40×20', 12, 22], ['Otro', 16, 27]])('E.T. %s conserva terminado y bamba', (curtainEtTube, aumento, marca) => {
  for (const model of ['CORTINA', 'CAMBIO CORTINA']) {
    const patch = { ...otro, curtainEtTube, curtainBottomFinish: 'ET', valanceHeight: 20 };
    const caidaTela = calc(model, patch).fabricDrop;
    const cortina = { abajo: 'ET', ...patch, ventana: { alto: 130, esquina: 20, desdeAbajo: 70 }, anchoCristal: 140 };
    const { pvc } = piezasCortina({ letra: 'A', frenteTela: 200, caidaTela, bamba: 20, anchoRollo: 250, cortina });
    expect(pvc[0].alto).toBe((70 + aumento) * 10);
    expect(pvc[0].marcas[0].mm).toBe(marca * 10);
    expect(pvc[1].alto).toBe(1130);
    expect(pvc.at(-1)).toMatchObject({ alto: 280, marcas: [] });
  }
});
const etOrder = patch => calculateOrder(payload('CORTINA', { curtainBottomFinish: 'ET', ...patch }));
test.each([['BLANCO', 'TAPTUBO30BLAN'], ['GRIS 7016', 'TAPTUBO30NEGR']])('reserva E.T. en %s', (structureColor, cap) => {
  const of = etOrder({ structureColor, curtainEtTube: 'Ø30', units: 2, valanceHeight: 20 }).ofs[0];
  const code = 'TUBGA30MM0MM1,5';
  expect(of.despiece.rows).toContainEqual(expect.objectContaining({ reference: code, units: 2, length: 189 }));
  expect(of.materials).toContainEqual(expect.objectContaining({ code, unitCode: 'BARRA', quantity: 0.63 }));
  expect(of.materials).toContainEqual(expect.objectContaining({ code: cap, quantity: 4 }));
  expect(of.materials.map(m => m.code).join()).not.toMatch(/PUNI280|TAPOPLUN280|VARILLAVAINARBLA/);
  expect(of.materials.map(m => m.code)).toContain('VARILLAVAINANEG5');
});
test('reserva manual, empalme y compatibilidad', () => {
  const manual = etOrder(otro);
  expect(manual.ofs[0].despiece.rows).toContainEqual(expect.objectContaining({ reference: '', name: '60×40' }));
  expect(manual.ofs[0].materials.every(m => m.code && !/TUBGA|TAPTUBO|PUNI280/.test(m.code))).toBe(true);
  expect(manual.diagnostics).toContainEqual(expect.objectContaining({ level: 'warn', message: expect.stringMatching(/a mano/) }));
  const largo = etOrder({ width: 620, reglasModificadas: true });
  expect(largo.ofs[0].calculation.valid).toBe(true);
  expect(largo.diagnostics).toContainEqual(expect.objectContaining({ level: 'warn', message: expect.stringMatching(/empalmar/) }));
  expect(etOrder({ ...otro, curtainEtMarkCm: 16 }).ofs[0].calculation.valid).toBe(false);
  expect(etOrder({}).ofs).toEqual(etOrder({ curtainEtTube: 'Ø40' }).ofs);
  const normal = patch => calculateOrder(payload('CORTINA', patch)).ofs[0];
  expect(normal({}).materials.map(m => m.code)).toEqual(expect.arrayContaining([
    expect.stringMatching(/^PUNI280/), expect.stringMatching(/^TAPOPLUN280/), 'VARILLAVAINARBLA'
  ]));
  expect(normal(otro).materials).toEqual(normal({}).materials);
  expect(normal(otro).despiece).toEqual(normal({}).despiece);
});

test.each([true, false])('PDF separa tubos de igual aumento, ventana %s', async curtainHasWindow => {
  const order = payload('CORTINA', { curtainHasWindow, curtainBottomFinish: 'ET', valanceHeight: 20, curtainWindowCorner: 15,
    curtainWindowFloorHeight: 70, curtainWindowHeight: 137 });
  const [a] = order.awnings;
  order.awnings.push({ ...a, id: 'b', of: '0232627', curtainEtTube: '40×20' });
  const normalized = normalizeOrder(order);
  const calculation = calculateOrder(order);
  expect(buildPlanteamientoPlan(normalized, calculation).fabricPages).toHaveLength(2);
  if (curtainHasWindow) {
    const top = curtainWindowStructureMeasures(a, { fabricDrop: 325 }).top;
    expect(curtainWindowStructureMeasures({ ...a, curtainEtTube: 'Ø30' }, { fabricDrop: 323 }).top).toBe(top);
  }
  const bytes = await buildOrderPlanteamientoPdf({ order: normalized, calculation });
  const loading = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  const pdf = await loading.promise;
  const texts = [];
  for (let n = 1; n <= pdf.numPages; n++) texts.push(...(await (await pdf.getPage(n)).getTextContent()).items.map(item => item.str));
  await loading.destroy();
  expect(texts).toEqual(expect.arrayContaining(['E.T. Ø40', 'E.T. 40×20']));
  // Ni abajo ni en la bamba, que con E.T. va soldada (Iván, 22/12/2026).
  expect(texts.join('|')).not.toContain('VARILLA BLANCA');
});

test.each(['CORTINA', 'CAMBIO CORTINA'])('%s valida los tres campos manuales y muestra el tubo en revisión', model => {
  const order = payload(model, { curtainBottomFinish: 'ET', ...otro });
  const [awning] = order.awnings;
  const missing = patch => getMissingFields({ ...awning, ...patch }).map(m => m.field);
  expect(missing({ curtainEtName: ' ', curtainEtIncreaseCm: 0, curtainEtMarkCm: 4 })).toEqual(
    expect.arrayContaining(['curtainEtName', 'curtainEtIncreaseCm', 'curtainEtMarkCm']));
  expect(missing({ curtainEtMarkCm: 16 })).toContain('curtainEtMarkCm');
  expect(missing({ curtainEtIncreaseCm: 3, curtainEtMarkCm: 4 })).toContain('curtainEtMarkCm');
  expect(missing({})).not.toContain('curtainEtMarkCm');
  expect(buildReviewSheetEntries(order, calculateOrder(order))[0].fields)
    .toContainEqual({ label: 'Tubo de la E.T.', value: '60×40' });
});
