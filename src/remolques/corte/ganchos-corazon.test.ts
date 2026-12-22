import { describe, expect, it } from 'vitest';
import { esGanchosCorazon, ganchosIntermedios, piezasLona, posicionesGanchos } from './lonaAlta.js';
import { generarCorteRemolques } from './index.js';
import { registrosDxf, valor } from '../../domain/corteLona/dxfTestHelpers.js';
import AR2605809 from './__fixtures__/AR2605809.json' with { type: 'json' };

// AR2605809 (Hijos de Pedro López, 30/11/2026): doble cortina con ganchos corazón en zig-zag, como su plantilla
// «RECOGE CON GANCHOS CORAZÓN.dwg» (0210217 doble, 0214565 solo detrás).
// El tipo que infiere TS del JS no lleva los campos que se añaden después a la pieza.
type Pieza = { w: number; ollaos: number[][]; ganchosCs: number[][]; ganchos: number[] };
type Piezas = { oreja: number; d: { p: Pieza; altoOreja: number }; t: { p: Pieza; altoOreja: number }; c: { geo: { uDelante: number; A: number }; ganchosCs: { u: number; ganchos: number[] }[] } };
const el = { ...AR2605809.elementos[0], of: '0234435' };

describe('ganchos corazón', () => {
  it('reconoce la general y la propia del cliente', () => {
    expect(esGanchosCorazon('GANCHOS CORAZON')).toBe(true);
    expect(esGanchosCorazon('Ganchos corazón hijos de Pedro López')).toBe(true);
    expect(esGanchosCorazon('GOMA')).toBe(false);
  });

  it('reparte como la plantilla: 5 cm de las puntas, a unos 25 cm, y los del contorno en medio', () => {
    // 0214565: raya de 113 cm, ganchos a 4,8 / 30,65 / 56,5 / 82,3 / 108,2 y en el contorno 17,7 / 43,5 / 69,3 / 95,1.
    const ys = posicionesGanchos(35, 35 + 1130);
    expect(ys).toHaveLength(5);
    expect(ys[0]).toBe(85);
    expect(ys[4]).toBe(1115);
    expect(ganchosIntermedios(ys)).toEqual([213.8, 471.3, 728.8, 986.3]);
  });

  it('paños: orejas sin ollaos y la raya C.S. a 7 cm por dentro de la lona hecha', () => {
    const P = piezasLona(el) as unknown as Piezas;
    for (const [cab, hecha] of [[P.d, 171], [P.t, 172.5]] as const) {
      const p = cab.p;
      const off = P.oreja === 0 ? 0 : (p.w - hecha * 10) / 2;
      expect(p.ollaos.every(([x]: number[]) => x > off - 1 && x < p.w - off + 1)).toBe(true);
      expect(p.ganchosCs.map(([x]: number[]) => Math.round(x))).toEqual([Math.round(off + 70), Math.round(p.w - off - 70)]);
      expect(p.ganchosCs[0][3]).toBe(cab.altoOreja);
      expect(p.ganchos.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('contorno: detrás en el doblez de la bastilla y delante a 17 cm de la lona hecha, en los dos laterales', () => {
    const P = piezasLona(el) as unknown as Piezas;
    const g = P.c.geo, cs = P.c.ganchosCs;
    expect(cs).toHaveLength(4);
    expect(new Set(cs.map((z: { u: number }) => z.u))).toEqual(new Set([g.uDelante + 170, g.A - 100]));
    for (const z of cs) expect(z.ganchos).toHaveLength(P.d.p.ganchos.length - 1);
  });

  it('el plano lleva las notas de la plantilla', () => {
    const dxf = generarCorteRemolques(AR2605809).archivo!.plano.dxf;
    const textos = registrosDxf(dxf).filter((r) => r.tipo === 'MTEXT').map((r) => String(valor(r, 1)).replaceAll('\\P', ' '));
    for (const nota of ['C.S. POR REVÉS +', 'GANCHOS CORAZÓN POR DERECHO', 'POR DERECHO EN B.ENF.', 'B.N. (3) + OLLAOS', 'ENFUNDAR 1 CM', 'DERECHO']) {
      expect(textos.some((t) => t.includes(nota))).toBe(true);
    }
  });
});
