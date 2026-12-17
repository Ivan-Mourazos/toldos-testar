import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';
import { buildFinalRows } from './reservationWorkbook.js';
import { generarCorteLona } from './corteLona/index.js';
import { summarizeFabricPage } from './planteamientoPdf.js';

const PVC = 'ALPHAARENP250|||250|||LONA PVC 580 ARENA 938 :250 AN|||PLASTICA (LONA)';
const PVC2 = 'ALPHANA04P250|||250|||PVC 580 NARANJA|||PLASTICA (LONA)';
const ACR = 'ACRILI2170P120|||120|||LONA ACRILICA MASACRIL NEGRO 2170|||ACRILICA (LONA)';
const bamba = (id, width, extra = {}) => ({ id, of: '0234480', model: 'BAMBALINA', workType: 'FABRIC_ONLY', units: 1, width,
  projection: 0, valanceHeight: 20, valanceCurve: 'RECTA', rotValance: 'NO', remate: 'COMO TELA', ...extra });
const pedido = (awnings, fabric = PVC) => ({ orderCode: 'AR2605832', sameFabric: true, fabric, awnings });
const largoCorte = (order) => generarCorteLona(order, { ofStockSacos: '0230811' }).cortes.conSacos.map((c) => c.largo / 1000);
const metros = (order) => calculateOrder(order).ofs.map((o) => o.calculation.fabricMl);
const suma = (v) => Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100;

describe('Bambalinas cortadas a máquina: los metros del corte (Iván, 01/12/2026)', () => {
  test('AR2605832: 4,04 m, como el corte, y se reservan 4,5', () => {
    const order = pedido([bamba('a', 400), bamba('b', 393)]);
    const calculo = calculateOrder(order);
    expect(suma(metros(order))).toBe(4.04);
    expect(largoCorte(order)).toEqual([4.04]);
    expect(buildFinalRows(calculo.ofs)).toMatchObject([{ of: '0234480', quantity: 4.5 }]);
    expect(summarizeFabricPage(calculo.ofs)).toEqual([{ code: 'ALPHAARENP250', amount: 4.04 }]);
  });

  test.each([
    ['varias unidades que no caben en un ancho', [bamba('a', 400, { units: 12 })]],
    ['OF distintas', [bamba('a', 400), bamba('b', 393, { of: '0234481' })]],
    ['cabe atravesada en el rollo', [bamba('a', 200)]],
    ['con onda', [bamba('a', 400, { valanceCurve: 'NORMAL' })]],
    ['bastillas al corte', [bamba('a', 400, { bambaBastillas: { izq: 0, der: 0 } })]]
  ])('%s: la suma coincide con el largo del corte', (_, awnings) => {
    const order = pedido(awnings);
    expect(suma(metros(order))).toBeCloseTo(largoCorte(order)[0], 2);
  });

  test('con los metros del corte no se dice tela girada: manda cómo la colocó el corte', () => {
    const calc = calculateOrder(pedido([bamba('a', 200)])).ofs[0].calculation;
    expect(calc.metrosDelCorte).toBe(true);
    expect(calc.fabricRotated).toBe(false);
  });

  test('el acrílico sigue con la cuenta de paños', () => {
    expect(calculateOrder(pedido([bamba('a', 400)], ACR)).ofs[0].calculation).not.toHaveProperty('metrosDelCorte');
  });

  test('la bamba en otro PVC gasta el largo de la tira; la tela del toldo no cambia', () => {
    const toldo = { id: 'a', of: '0234482', model: 'CAMBIO TELA', workType: 'FABRIC_ONLY', units: 1, width: 400, projection: 250,
      valanceHeight: 20, valanceCurve: 'RECTA', hasValance: true, cambioTelaExtraCm: 40 };
    const con = calculateOrder(pedido([{ ...toldo, valanceFabric: PVC2 }]));
    const acr = calculateOrder(pedido([{ ...toldo, valanceFabric: ACR }]));
    expect(con.ofs[0].calculation.valanceFabricMl).toBe(4.04);
    expect(con.ofs[0].calculation.fabricMl).toBe(acr.ofs[0].calculation.fabricMl);
    expect(con.ofs[0].materials.map((m) => m.quantity)).toEqual([acr.ofs[0].materials[0].quantity, 4.04]);
    expect(acr.ofs[0].calculation).not.toHaveProperty('metrosDelCorte');
  });
});
