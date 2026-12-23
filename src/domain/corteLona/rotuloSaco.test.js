import { describe, expect, it } from 'vitest';
import { rotuloSaco } from './rotuloSaco.js';
import { anchoArial } from './texto.js';

const caja = t => { const w = anchoArial(t.valor, t.h) / 2; return { x0: t.x - w, x1: t.x + w, y0: t.y - t.h / 2, y1: t.y + t.h / 2 }; };

// Iván, 23/12/2026: aire en los textos de los sacos de stock.
describe('rótulo de los sacos de stock', () => {
  it.each([[2700, 950], [2700, 750], [1400, 950], [750, 2630], [800, 1200]])('%i × %i: con aire hasta el contorno y entre textos', (ancho, hueco) => {
    const ts = rotuloSaco({ x: 100, y: 50, ancho, hueco }, '0230811', '270X95');
    expect(ts.map(t => t.valor)).toEqual(['0230811', 'SACO', '270X95', 'STOCK']);
    expect(new Set(ts.map(t => t.h)).size).toBe(1);
    const h = ts[0].h, cs = ts.map(caja);
    expect(h).toBeGreaterThan(80);
    for (const c of cs) {
      expect(Math.min(c.x0 - 100, 100 + ancho - c.x1, c.y0 - 50, 50 + hueco - c.y1)).toBeGreaterThan(.5 * h);
      for (const o of cs) if (o !== c) expect(Math.max(o.x0 - c.x1, c.x0 - o.x1, o.y0 - c.y1, c.y0 - o.y1)).toBeGreaterThan(.55 * h);
    }
  });

  it('tumbado, en dos renglones de dos; de pie, los cuatro uno debajo de otro', () => {
    const filas = s => new Set(rotuloSaco({ x: 0, y: 0, ...s }, '0230811', '270X95').map(t => Math.round(t.y))).size;
    expect(filas({ ancho: 2700, hueco: 950 })).toBe(2);
    expect(filas({ ancho: 750, hueco: 2630 })).toBe(4);
  });
});
