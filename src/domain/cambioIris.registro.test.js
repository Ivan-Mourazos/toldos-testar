import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';
import { normalizeOrder } from './validation.js';
import { getMissingFields } from './awningCompleteness.js';
import { corteReadiness, motivoCorteManual } from './corteReadiness.js';

const awning = {
  id: 'ci', of: '0234837', model: 'CAMBIO IRIS', workType: 'FABRIC_ONLY', units: 1, width: 300, projection: 250,
  valanceHeight: 0, rotFabric: 'NO', curtainHasWindow: true, curtainWindowHeight: 140,
  curtainWindowFloorHeight: 60, curtainWindowReference: 'SUELO', irisGlassCurtain: false, cambioIrisNewZip: false
};
const order = (patch = {}) => normalizeOrder({ orderCode: 'AR2606018', fabric: 'ACR NEGRO', sameFabric: true, awnings: [{ ...awning, ...patch }] });

describe('Cambio Iris registrado en el dominio', () => {
  test('normalizeOrder conserva telón, ventana, suma y cremallera', () => {
    expect(order().awnings[0]).toMatchObject({ model: 'CAMBIO IRIS', curtainHasWindow: true, curtainWindowHeight: 140, irisGlassCurtain: false, cambioTelaExtraCm: 40, cambioIrisNewZip: false });
    expect(order({ irisGlassCurtain: true, curtainHasWindow: false }).awnings[0].irisGlassCurtain).toBe(true);
  });

  test('calculateOrder lo calcula y reserva el cristal', () => {
    const [of] = calculateOrder(order()).ofs;
    expect(of.calculation).toMatchObject({ model: 'CAMBIO IRIS', valid: true, glassCode: 'CRISESTP140350C' });
    expect(of.materials.map((line) => line.code)).toContain('CRISESTP140350C');
  });

  test('faltan telón y medidas de ventana', () => {
    const missing = (patch) => getMissingFields(order(patch).awnings[0], order(patch)).map((item) => item.field);
    expect(missing({ curtainHasWindow: null })).toContain('curtainHasWindow');
    expect(missing({ curtainWindowHeight: 0 })).toContain('curtainWindowHeight');
    expect(missing({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisZipColor: 'GRIS' })).not.toContain('curtainHasWindow');
    expect(missing({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisNewZip: true })).toContain('cambioIrisZipColor');
    expect(missing({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisNewZip: true, cambioIrisZipColor: 'GRIS' })).not.toContain('cambioIrisZipColor');
    expect(missing({ cambioIrisNewZip: true })).not.toContain('cambioIrisZipColor');
  });

  test('el corte se hace a mano', () => {
    expect(corteReadiness(order().awnings[0].model).ready).toBe(false);
    expect(motivoCorteManual(order({ curtainHasWindow: false }).awnings[0])).toMatch(/a mano/);
  });
});
