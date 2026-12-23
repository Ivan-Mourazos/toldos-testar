import { describe, expect, test } from 'vitest';
import { firmaToldo } from './corteLonaEstado.js';

const firma = (cambio) => firmaToldo({
  orderCode: 'AR1', customer: 'P', technician: 'IVÁN', structureColor: 'BLANCO',
  fabric: 'PVC580MAR|||250|||LONA PVC 580 MARFIL :250 AN|||PLASTICA (LONA)',
  awnings: [{
    id: 'a', of: '0239991', units: 1, width: 310, projection: 250, hasValance: true, valanceHeight: 20, valanceCurve: 'RECTA',
    device: 'MAQ. INTERIOR', crankHeight: 170, machineSide: 'M.F.IZQ', placement: 'TECHO', rotFabric: 'NO', rotValance: 'NO',
    remate: 'COMO TELA', curtainHasWindow: false, curtainFinish: 'NORMAL', ...cambio
  }]
}, 0);
const et = { model: 'CORTINA', curtainBottomFinish: 'ET' };

describe('Firma del corte con el tubo de la E.T.', () => {
  // Firmas calculadas con el código anterior al tubo (main 9b66fe8a): los cortes guardados con ellas siguen al día.
  test.each([
    ['7a3940b612fe', et], ['5fa90db64596', { model: 'CORTINA', curtainBottomFinish: 'TUBO DE CARGA' }],
    ['65f65c7b6989', { ...et, model: 'CAMBIO CORTINA' }], ['b548534f2da7', { model: 'CAMBIO TELA' }]
  ])('el corte %s, guardado antes del tubo, no sale desfasado', (anterior, cambio) => {
    expect(firma(cambio).slice(0, 12)).toBe(anterior);
    expect(firma({ ...cambio, curtainEtTube: 'Ø40', curtainEtName: '', curtainEtIncreaseCm: null, curtainEtMarkCm: null }).slice(0, 12)).toBe(anterior);
  });

  test('cambiar de tubo sí pide otro corte, aunque el aumento sea el mismo', () => {
    const otro = { curtainEtTube: 'Otro', curtainEtName: '60×40', curtainEtIncreaseCm: 12, curtainEtMarkCm: 21 };
    expect(new Set([et, { ...et, curtainEtTube: 'Ø30' }, { ...et, curtainEtTube: '40×20' }, { ...et, ...otro }].map(firma)).size).toBe(4);
  });
});
