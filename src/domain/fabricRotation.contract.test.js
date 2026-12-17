import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';

const estrecha = 'ACRILI2170P120';
const ancha = 'ALPHABL03P300';

describe('consumo de tela en ambos sentidos por modelo', () => {
  const casos = [
    ['AGATA BOX', 3.158, 7.2, { submodel: 'OPEN', armCount: 2 }],
    ['AMBAR BOX', 3.19, 6.591169, { projection: 120 }],
    ['ARZUA PRO', 3.176, 7.2, { device: 'MAQ. EXTERIOR' }],
    ['CAMBIO IRIS', 3.3, 7.2, {}],
    ['CORTINA', 3.175, 7.2, { device: 'MAQ. EXTERIOR' }],
    ['SELENA', 3.18, 7.5, { device: 'MAQ. INTERIOR' }],
    ['ELECTRA', 3.175, 7.2, {
      device: 'MAQ. EXTERIOR', submodel: 'SIN COFRE / CON GUÍA', electraSupport: 'UNIVERSAL 3 AGUJEROS'
    }],
    ['CAMBIO TELA', 3.3, 7.2, {}],
    ['CAMBIO CORTINA', 3.3, 7.2, {}],
    ['CAMBIO ANTICA', 3.3, 6, { anticaVariant: 'TUBO 30X10 CON BAMBA' }],
    ['ENROLLABLE', 3.3, 6.75, {}],
    ['BAMBALINA', 3.97, 5.6, { width: 397, valanceHeight: 135 }, 'ACRILI2170P200', 4],
    ['GALICIA', 3.67, 9.6, { width: 380, device: 'MAQ. EXTERIOR', armCount: 3 }, ancha, 4],
    ['MAXISCREEM', 3.17, 7.2, { submodel: 'CON CABLE' }],
    ['MONOBLOCK 350', 3.158, 7.2, { armCount: 2 }],
    ['PUNTO RECTO', 3.18, 6.741169, { projection: 120 }],
    ['CUARZO BOX', 3.115, 7.2, {}],
    ['PERLA BOX', 3.108, 7.2, {}],
    ['CORAL BOX', 3.074, 7.2, {}],
    ['XACOBEO', 3.181, 7.2, { device: 'MAQ. EXTERIOR' }]
  ];

  // En girada se mide solo el frente, sin margen.
  test.each(casos)('%s gira cuando cabe y ahorra tela', (model, ml, _mlDerecha, cambios, tela = ancha) => {
    expect(calcular(model, tela, cambios)).toMatchObject({
      valid: true, fabricRotated: true, mainFabricPanels: 1, mainFabricMl: ml
    });
  });

  test.each(casos)('%s conserva los paños cuando la caída supera el ancho del rollo', (model, _mlGirada, ml, cambios, _tela, panels = 3) => {
    expect(calcular(model, estrecha, cambios)).toMatchObject({
      valid: true, fabricRotated: false, mainFabricPanels: panels, mainFabricMl: ml
    });
  });
});

describe('bambalina en otra tela', () => {
  test.each([
    ['ANTICA', 1.13, { projection: 80, anticaVariant: 'TUBO 30X10 CON BAMBA' }],
    ['CORTINA', 1.14, { width: 114, device: 'MAQ. EXTERIOR' }]
  ])('%s reúne las unidades de bamba a lo ancho', (model, ml, cambios) => {
    const orden = { width: 113, units: 4, valanceHeight: 25, valanceFabric: estrecha, ...cambios };
    expect(calcular(model, ancha, orden)).toMatchObject({
      valanceFabricRotated: true, valanceFabricPanels: 1, valanceFabricMl: ml
    });
  });

  test('con una caída que supera el ancho de su rollo conserva los paños', () => {
    expect(calcular('CAMBIO TELA', ancha, { width: 250, valanceHeight: 125, valanceFabric: estrecha }))
      .toMatchObject({ valanceFabricRotated: false, valanceFabricPanels: 3, valanceFabricMl: 3.9 });
  });
});

function calcular(model, fabric, cambios) {
  const result = calculateOrder({
    orderCode: 'AR-GIRO', sameFabric: true, fabric, structureColor: 'BLANCO',
    awnings: [{
      id: 'giro', of: '0399999', model, units: 1, width: 330, projection: 200, valanceHeight: 0,
      structureColor: 'BLANCO', placement: 'FRONTAL', device: 'MAQUINA', crankHeight: 150,
      machineSide: 'M.F.DER', rotFabric: 'NO', rotValance: 'NO', valanceCurve: 'RECTA',
      tubeLoad: 'TUBO DE CARGA EVO 80', curtainHasWindow: false, curtainFinish: 'NORMAL',
      curtainSupport: 'UNIVERSAL 3 AGUJEROS', ...cambios
    }]
  });
  return result.ofs[0].calculation;
}
