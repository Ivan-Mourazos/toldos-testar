import { describe, expect, it } from 'vitest';
import { calculateOrder } from './rules.js';
import { pedido5652 } from './corteLona/fixtures/pedido5652.js';
import { calculateFaldon, mlTelaFaldon, mlCristalFaldon } from './faldonRules.js';

describe('reserva de faldones', () => {
  it('AR2605652 reserva 11 m de acrílico y 3 m de cristal con ambos delanteros inclinados', () => {
    const order = pedido5652();
    const { ofs, diagnostics } = calculateOrder(order);
    expect(diagnostics).toEqual([
      expect.objectContaining({ awningId: 'A', level: 'warn', message: expect.stringMatching(/centro a centro.*181 cm.*203,1 cm/) }),
      expect.objectContaining({ awningId: 'A', level: 'warn', message: expect.stringMatching(/Diagonal 2.*271 cm.*275,7 cm/) }),
      expect.objectContaining({ awningId: 'B', level: 'warn', message: expect.stringMatching(/Diagonal 1.*273 cm.*281,4 cm/) })
    ]);
    const suma = codigo => ofs.flatMap(o => o.materials).filter(m => m.code === codigo).reduce((ml, m) => ml + m.quantity, 0);
    expect(suma('ACRILI2170P120')).toBe(11);
    expect(suma('CRISTATP137650')).toBe(3);
    expect(suma('OLLAOLPN14')).toBe(16);

    order.awnings[1].of = '0234184';
    expect(calculateOrder(order).ofs.map(o => o.calculation.reservedFabricMl)).toEqual([5.5, 5.5]);
  });

  it('las tiras indicadas no suman tela aunque no quepan en los retales', () => {
    const r = calculateFaldon({ order: { fabric: 'ACRILI2170P120' },
      awning: { units: 2, faldon: { mano: 'MFI', medidaDesdePared: 100, alturaAtras: 240, alturaDelante: 240,
        remates: { pared: { tipo: 'BN_TIRA' }, abajo: { tipo: 'BN_TIRA', tiraConOreja: true } } } } });
    expect(r.calculation.reservedFabricMl).toBe(5);
  });

  it('redondea una sola vez cuando dos cuerpos de la misma OF y tela gastan 1,01 m cada uno', () => {
    const order = pedido5652();
    for (const awning of order.awnings) {
      awning.model = 'FALDON FRONTAL';
      awning.faldon = { tipo: 'FRONTAL', frente: 100, alturaIzq: 91, alturaDer: 91 };
    }
    const { ofs } = calculateOrder(order);
    expect(ofs.reduce((sum, o) => sum + o.calculation.reservedFabricMl, 0)).toBe(2.5);
    order.sameFabric = false;
    order.awnings[0].fabric = 'ACRILI2170P120';
    order.awnings[1].fabric = 'ACRILI2427P120';
    expect(calculateOrder(order).ofs.map(o => o.calculation.reservedFabricMl)).toEqual([1.5, 1.5]);
  });

  it('los flejes de PVC que no caben en el sobrante comparten ancho de rollo', () => {
    const r = calculateFaldon({ order: { fabric: 'STPLUSMA13P300' },
      awning: { faldon: { tipo: 'FRONTAL', frente: 276, alturaIzq: 240, alturaDer: 240,
        remates: { izquierda: { tipo: 'ET_FLEJE' }, derecha: { tipo: 'ET_FLEJE' } } } } });
    expect(r.calculation.reservedFabricMl).toBe(5);
  });

  it('paños verticales: AR2602384 A, 250,6 × 327,1 en acrílico de 120 → 3 paños × 3,271 = 9,81 → 10 (RPS 10)', () => {
    const r = calculateFaldon({ order: { fabric: 'ACRILI2170P120' },
      awning: { faldon: { mano: 'MFI', medidaDesdePared: 245.6, separacion: 12, alturaAtras: 309, alturaDelante: 207.5,
        desnivelBajo: 6.29, remates: { pared: { tipo: 'BN', bastilla: 4 }, delante: { tipo: 'BN', bastilla: 1 },
          abajo: { tipo: 'BN_TIRA', tiraConOreja: true } } } } });
    expect(r.calculation.reservedFabricMl).toBe(10);
  });
  it('frontal AR2602384 B, 342 × 214 → 3 × 2,14 = 6,42 → 6,5', () => {
    expect(mlTelaFaldon({ ancho: 342, alto: 214 }, 120)).toBe(6.5);
  });
  it('PVC de 300 que cabe en un paño', () => {
    expect(mlTelaFaldon({ ancho: 268, alto: 400 }, 300)).toBe(4);
  });
  it('cristal: la ventana a lo ancho del rollo de 140 si cabe', () => {
    expect(mlCristalFaldon({ ancho: 301, alto: 113 })).toBe(3.5); // 3,01 → 3,5
  });
  it('AR2603365 A: reserva tres largos de 144 cm para el cristal de 337 × 144', () => {
    expect(mlCristalFaldon({ ancho: 337, alto: 144 })).toBe(4.5);
  });

  it('avisa de la discrepancia entre centros sin impedir la reserva', () => {
    const r = calculateFaldon({ order: { fabric: 'ACRILI2170P120' },
      awning: { model: 'FALDON LATERAL', faldon: { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 245.6,
        separacion: 0, alturaAtras: 309, alturaDelante: 207.5, medidaCentroACentro: 270 } } });
    expect(r.calculation.valid).toBe(true);
    expect(r.calculation.reservedFabricMl).toBeGreaterThan(0);
    expect(r.diagnostics).toEqual([expect.objectContaining({ level: 'warn', message: expect.stringMatching(/desde centro a centro/) })]);
  });
  it('reserva los ollaos N14 de la bastilla a 20 cm de los extremos y con paso de 50 cm', () => {
    const r = calculateFaldon({
      order: { fabric: 'ACRILI2170P120' },
      awning: { model: 'FALDON LATERAL', units: 2,
        faldon: { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 200, alturaAtras: 240, alturaDelante: 150 } }
    });
    expect(r.materials).toContainEqual(expect.objectContaining({ code: 'OLLAOLPN14', quantity: 10 }));
  });

  it('reserva las tiras y sus centros de ollao en la misma OF del cuerpo', () => {
    const r = calculateFaldon({ order: { fabric: 'ACRILI2170P120' },
      awning: { of: '0234183', units: 2, faldon: { mano: 'MFI', medidaDesdePared: 100, alturaAtras: 245,
        alturaDelante: 200, remates: { pared: { tipo: 'BN_TIRA' }, abajo: { tipo: 'BN_TIRA', tiraConOreja: true } } } } });
    expect(r.materials).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'ACRILI2170P120', quantity: 5.5 }),
      expect.objectContaining({ code: 'OLLAOLPN14', quantity: 18 })
    ]));
  });

  it('calculateFaldon avisa si falta una medida', () => {
    const r = calculateFaldon({ order: { sameFabric: false }, awning: { id: 'a', of: '0000001', model: 'FALDON LATERAL', faldon: { tipo: 'LATERAL' } } });
    expect(r.diagnostics.some((d) => d.level === 'error')).toBe(true);
  });
});
