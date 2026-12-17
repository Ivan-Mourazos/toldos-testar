import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';
import { anticaConfigFromLegacy, isLegacyAnticaConfig, ANTICA_DROP } from './anticaConfig.js';
import { fabricDropSummary } from './fabricDropAdjustment.js';
import { getMissingFields } from './awningCompleteness.js';

// Configurador nuevo de la Antica (spec 2026-12-16): soporte, altura soporte-brazo, tubo de
// carga (Ø libre en el redondo), bajar más y contrapeso.
function order(awning, overrides = {}) {
  return {
    orderCode: 'AR-ANTICA-NUEVA', customer: 'CLIENTE', technician: 'IVÁN',
    fabric: 'ACR NEGRO', sameFabric: true, structureColor: 'BLANCO',
    awnings: [{
      id: 'antica-n', of: '0230001', model: 'ANTICA', units: 1,
      width: 300, projection: 200, valanceHeight: 0, valanceFabric: '',
      anticaVariant: '', anticaSupport: '3 AGUJEROS', anticaSupportHeight: 50,
      anticaLoadTube: '50X30', anticaTubeDiameterMm: null, anticaLowerMore: true, anticaCounterweight: '',
      device: 'MAQUINA', crankHeight: 200, machineSide: 'M.F.DER',
      sensor: 'SIN SENSOR', placement: 'FRONTAL', wallType: '',
      valanceCurve: 'RECTA', rotFabric: 'NO', rotValance: 'NO',
      ...awning
    }],
    ...overrides
  };
}

const run = (awning, overrides) => {
  const result = calculateOrder(order(awning, overrides));
  return { ...result.ofs[0], diagnostics: result.diagnostics };
};
const diagonal = Math.hypot(200, 50);
const r1 = (value) => Math.round(value * 10) / 10;

describe('Antica nueva: caída de tela', () => {
  const soportes = ['3 AGUJEROS', 'OTRO'];
  const tubos = [['50X30', null], ['30X10', null], ['REDONDO', 33], ['REDONDO', 42], ['REDONDO', 60]];
  const bambas = ['NO', 'MISMA', 'OTRA'];
  const casos = [];
  for (const soporte of soportes) for (const [tubo, d] of tubos) for (const bajar of [true, false])
    for (const bamba of bambas) for (const contrapeso of bamba === 'NO' ? [''] : ['SI', 'NO'])
      for (const device of ['MAQUINA', 'MOTOR']) casos.push({ soporte, tubo, d, bajar, bamba, contrapeso, device });

  test.each(casos)('$soporte · $tubo $d · bajar $bajar · bamba $bamba · contrapeso $contrapeso · $device', (c) => {
    const result = run({
      anticaSupport: c.soporte, anticaLoadTube: c.tubo, anticaTubeDiameterMm: c.d,
      anticaLowerMore: c.bajar, anticaCounterweight: c.contrapeso, device: c.device,
      valanceHeight: c.bamba === 'NO' ? 0 : 20, valanceFabric: c.bamba === 'OTRA' ? 'ACR BLANCO' : ''
    });
    const calc = result.calculation;
    const sameValance = c.bamba === 'MISMA';
    const counter = c.contrapeso === 'SI';
    const expected = diagonal + 40 + 15 + (c.bajar ? 15 : 0) + (counter && sameValance ? 6 : 0) + (sameValance ? 20 : 0);
    expect(calc.valid).toBe(true);
    expect(calc.fabricDrop).toBe(r1(expected));
    expect(calc.fabricWidth).toBe(c.device === 'MOTOR' ? 289 : 288);
    expect(calc.rollTubeLength).toBe(c.device === 'MOTOR' ? 290 : 289);
    // El tubo de carga mide el frente de la tela (17/12/2026).
    expect(calc.structureLength).toBe(calc.fabricWidth);
    expect(calc.valanceDrop).toBe(c.bamba === 'OTRA' ? 20 + 5 + (counter ? 6 : 0) : 0);
    const sum = calc.anticaDropParts.reduce((total, part) => total + part.cm, 0);
    expect(r1(sum)).toBe(calc.fabricDrop);

    const rows = result.despiece.rows;
    const load = rows.find((row) => /^(TUBO|PLETINA) CARGA/.test(row.name));
    expect(load.length).toBe(calc.fabricWidth);
    if (c.tubo === '50X30') expect(load).toMatchObject({ name: 'TUBO CARGA 50 X 30', reference: 'TUBGA50MM30MM2MM' });
    if (c.tubo === '30X10') expect(load).toMatchObject({ name: 'PLETINA CARGA 30 X 10', reference: 'PLEAC30MM10' });
    if (c.tubo === 'REDONDO') expect(load).toMatchObject({ name: `TUBO CARGA Ø${c.d}`, reference: null });
    const counterRow = rows.find((row) => row.name.startsWith('PLETINA CONTRAPESO'));
    if (counter) expect(counterRow).toMatchObject({ name: 'PLETINA CONTRAPESO 25 X 4', reference: 'PLA4BLAN25MM635C', length: calc.fabricWidth });
    else expect(counterRow).toBeUndefined();
  });

  test('los aumentos son parámetros con nombre', () => {
    expect(ANTICA_DROP).toEqual({ rollWrapCm: 40, loadTubeEntryCm: 15, lowerMoreCm: 15, counterweightCm: 6, separateValanceExtraCm: 5 });
  });

  test('el resumen de la tarjeta enseña cada sumando con su nombre', () => {
    const awning = order({ valanceHeight: 20, anticaCounterweight: 'SI', fabricDropAdjustmentCm: 2 }).awnings[0];
    const result = run(awning);
    const summary = fabricDropSummary(awning, result.calculation);
    expect(summary.text).toBe('Caída de tela 304,2 cm = diagonal 206,2 + enrolle 40 + E.T. 15 + bajar más 15 + contrapeso 6 + bamba 20 + ajuste 2');
    expect(r1(summary.parts.reduce((t, p) => t + p.cm, 0))).toBe(summary.total);
  });

  test('sin «bajar más» ni bamba no salen esos sumandos', () => {
    const result = run({ anticaLowerMore: false });
    expect(result.calculation.anticaDropParts.map((part) => part.label)).toEqual(['diagonal', 'enrolle', 'E.T.']);
  });
});

describe('Antica nueva: datos que faltan', () => {
  test('pide soporte, altura, tubo de carga y, con bamba, contrapeso', () => {
    const result = run({ anticaSupport: '', anticaSupportHeight: null, anticaLoadTube: '', valanceHeight: 20, anticaCounterweight: '' });
    expect(result.calculation.valid).toBe(false);
    const error = result.diagnostics.find((item) => item.level === 'error').message;
    expect(error).toContain('soporte');
    expect(error).toContain('altura soporte-brazo');
    expect(error).toContain('tubo de carga');
    expect(error).toContain('contrapeso');
  });

  test('el tubo redondo pide su Ø', () => {
    const result = run({ anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: null });
    expect(result.calculation.valid).toBe(false);
    expect(result.diagnostics.find((item) => item.level === 'error').message).toContain('Ø del tubo');
  });

  test('sin bamba no pide contrapeso ni avisa de nada fijo', () => {
    const result = run({});
    expect(result.calculation.valid).toBe(true);
    expect(result.diagnostics).toEqual([]);
  });

  test('la tarjeta marca los campos que faltan', () => {
    const awning = order({ anticaSupport: '', anticaSupportHeight: null, anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: null, valanceHeight: 20 }).awnings[0];
    const fields = getMissingFields({ ...awning, structureColor: 'BLANCO', fabric: 'ACR NEGRO' }).map((item) => item.field);
    expect(fields).toEqual(expect.arrayContaining(['anticaSupport', 'anticaSupportHeight', 'anticaTubeDiameterMm', 'anticaCounterweight']));
    expect(fields).not.toContain('anticaVariant');
  });
});

describe('Antica: pedidos guardados', () => {
  test('con la configuración antigua es un pedido antiguo', () => {
    expect(isLegacyAnticaConfig({ anticaVariant: 'TUBO 50X30 CONTRAPESO' })).toBe(true);
    expect(isLegacyAnticaConfig({ anticaVariant: '' })).toBe(false);
  });

  test.each([
    ['ENTRADA TUBO Ø33 MM', { anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 33, anticaCounterweight: '', anticaSupport: '' }],
    ['ENTRADA TUBO Ø42 MM', { anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 42, anticaCounterweight: '', anticaSupport: '' }],
    ['TUBO 50X30 CONTRAPESO', { anticaLoadTube: '50X30', anticaCounterweight: 'SI', anticaSupport: '' }],
    ['TUBO 50X30 SIN BAMBA', { anticaLoadTube: '50X30', anticaCounterweight: '', anticaSupport: '' }],
    ['TUBO 30X10 CON BAMBA', { anticaLoadTube: '30X10', anticaCounterweight: 'NO', anticaSupport: '' }],
    ['SOPORTE FIJO 3 AGUJEROS', { anticaLoadTube: '', anticaCounterweight: '', anticaSupport: '3 AGUJEROS' }]
  ])('al editar %s rellena solo lo que se deduce', (variant, expected) => {
    const converted = anticaConfigFromLegacy({ model: 'ANTICA', anticaVariant: variant, anticaSupportHeight: 45 });
    expect(converted).toMatchObject({ ...expected, anticaVariant: '', anticaLowerMore: true, anticaSupportHeight: 45 });
  });

  test('un toldo ya nuevo no se toca', () => {
    const awning = { model: 'ANTICA', anticaVariant: '', anticaLoadTube: '30X10' };
    expect(anticaConfigFromLegacy(awning)).toBe(awning);
  });
});

describe('Cambio Antica con el configurador nuevo', () => {
  const cambio = (awning) => run({ model: 'CAMBIO ANTICA', width: 300, projection: 250, cambioAnticaExtraCm: 4, anticaSupport: '', anticaSupportHeight: null, ...awning });

  test('la caída sigue siendo la medida de la tela vieja más lo sumado', () => {
    for (const anticaLoadTube of ['50X30', '30X10']) {
      expect(cambio({ anticaLoadTube }).calculation.fabricDrop).toBe(254);
    }
    expect(cambio({ anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 42 }).calculation.fabricDrop).toBe(254);
  });

  test('pide el tubo de carga, no el soporte', () => {
    const result = cambio({ anticaLoadTube: '' });
    expect(result.calculation.valid).toBe(false);
    expect(result.diagnostics.find((item) => item.level === 'error').message).toContain('tubo de carga');
    expect(cambio({}).calculation.valid).toBe(true);
  });
});

describe('Antica: limpieza de datos al guardar', () => {
  test('sin bamba no se guarda el contrapeso, y «bajar más» solo cuenta en Antica', () => {
    const result = run({ valanceHeight: 0, anticaCounterweight: 'SI' });
    expect(result.calculation.valid).toBe(true);
    expect(result.despiece.rows.some((row) => row.name.startsWith('PLETINA CONTRAPESO'))).toBe(false);
  });
});

describe('Antica: lo que se guarda', () => {
  test('sin bamba el contrapeso se guarda vacío; «bajar más» queda en Sí fuera de la Antica', async () => {
    const { normalizeOrder } = await import('./validation.js');
    const saved = normalizeOrder(order({ valanceHeight: 0, anticaCounterweight: 'SI', anticaLowerMore: false })).awnings[0];
    expect(saved).toMatchObject({ anticaCounterweight: '', anticaLowerMore: false, anticaSupport: '3 AGUJEROS', anticaLoadTube: '50X30' });
    const other = normalizeOrder(order({ model: 'PUNTO RECTO', anticaLowerMore: false })).awnings[0];
    expect(other).toMatchObject({ anticaLowerMore: true, anticaLoadTube: '', anticaSupport: '' });
  });

  test('un pedido antiguo guardado conserva su configuración y su cálculo', async () => {
    const { normalizeOrder } = await import('./validation.js');
    const saved = normalizeOrder(order({ anticaVariant: 'TUBO 50X30 CONTRAPESO', anticaSupport: '', anticaLoadTube: '', valanceHeight: 20 })).awnings[0];
    expect(saved.anticaVariant).toBe('TUBO 50X30 CONTRAPESO');
    const result = run({ anticaVariant: 'TUBO 50X30 CONTRAPESO', anticaSupport: '', anticaLoadTube: '', valanceHeight: 20 });
    expect(result.calculation.anticaDropParts).toBeUndefined();
    expect(result.calculation.variant).toBe('TUBO 50X30 CONTRAPESO');
  });
});

describe('Antica: contrapeso', () => {
  test('es la pletina de aluminio 25×4, blanca o negra según el lacado, del largo del frente de la tela', () => {
    const white = run({ valanceHeight: 20, anticaCounterweight: 'SI' });
    const black = run({ valanceHeight: 20, anticaCounterweight: 'SI' }, { structureColor: 'NEGRO' });
    const row = (result) => result.despiece.rows.find((item) => item.name === 'PLETINA CONTRAPESO 25 X 4');
    const width = white.calculation.fabricWidth;
    expect(width).toBe(288);
    expect(row(white)).toMatchObject({ reference: 'PLA4BLAN25MM635C', length: width, units: 1 });
    expect(row(black)).toMatchObject({ reference: 'PLA4NEGR25MM635C', length: width });
    const material = white.materials.find((item) => item.code === 'PLA4BLAN25MM635C');
    expect(material.quantity).toBeCloseTo(width / 635, 5);
  });

  test('la pletina 30×10 es solo una opción de tubo de carga', () => {
    const result = run({ anticaLoadTube: '30X10', valanceHeight: 20, anticaCounterweight: 'NO' });
    expect(result.despiece.rows.filter((row) => row.reference === 'PLEAC30MM10').map((row) => row.name).sort()).toEqual(['BRAZO ANTICA', 'PLETINA CARGA 30 X 10']);
  });
});

describe('Antica: tela girada', () => {
  test('AR2605851: salida 80 y soporte 80 en rollo de 200, la caída de 200 entra y gasta el frente', () => {
    const result = run({
      width: 152, projection: 80, anticaSupportHeight: 80, anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 30,
      // Ángel resta 3,1 para que la caída quede en 200 y entre girada en el rollo de 200.
      valanceHeight: 20, anticaCounterweight: 'NO', device: 'MOTOR', fabricDropAdjustmentCm: -3.1
    }, { fabric: 'ACRILI2018P200' });
    const calc = result.calculation;
    expect(calc.fabricDrop).toBe(200);
    expect(calc.fabricWidth).toBe(141);
    expect(calc.fabricRotated).toBe(true);
    expect(calc.mainFabricMl).toBe(1.41);
  });

  test('con un rollo de 200 y la caída dentro, los ML son el frente de la tela', () => {
    const result = run({ projection: 100 }, { fabric: 'ACRILI2018P200' });
    const calc = result.calculation;
    expect(calc.fabricWidth).toBe(288);
    expect(calc.fabricDrop).toBeLessThan(200);
    expect(calc.fabricRotated).toBe(true);
    expect(calc.mainFabricPanels).toBe(1);
    expect(calc.mainFabricMl).toBe(2.88);
  });

  test('con un rollo de 120 la caída no entra a lo ancho y va derecha, por paños', () => {
    const calc = run({ projection: 100 }).calculation;
    expect(calc.fabricRotated).toBe(false);
    expect(calc.mainFabricPanels).toBe(3);
    expect(calc.mainFabricMl).toBeCloseTo(3 * calc.fabricDrop / 100, 2);
  });
});
