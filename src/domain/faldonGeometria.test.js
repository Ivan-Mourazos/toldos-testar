import { describe, expect, it } from 'vitest';
import { geometriaFaldon } from './faldonGeometria.js';

const r = (v) => Math.round(v * 10) / 10;
const caja = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))].map(r);

const AR2602384B = { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
  remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1 }, derecha: { tipo: 'BN', bastilla: 4 } } };

describe('geometriaFaldon', () => {
  it('frontal AR2602384 B: corte 342 × 214', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    expect(r(g.caja.ancho)).toBe(342);
    expect(r(g.caja.alto)).toBe(214);
    expect(caja(g.terminado)).toEqual([1, 4, 338, 208]);
  });

  it('rayas como el DXF real: arriba a 12, abajo a 8 y 20, derecha a 8, izquierda (BN1) sin raya', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    const por = (b) => g.rayas.filter((x) => x.borde === b).map((x) => x.distancia).sort((a, b) => a - b);
    expect(por('arriba')).toEqual([12]);
    expect(por('abajo')).toEqual([8, 20]);
    expect(por('derecha')).toEqual([8]);
    expect(por('izquierda')).toEqual([]);
    const arriba = g.rayas.find((x) => x.borde === 'arriba');
    expect([r(arriba.y1), r(Math.min(arriba.x1, arriba.x2)), r(Math.max(arriba.x1, arriba.x2))]).toEqual([202, 1, 338]); // a lo largo del terminado
    const derecha = g.rayas.find((x) => x.borde === 'derecha');
    expect([r(derecha.x1), r(Math.min(derecha.y1, derecha.y2)), r(Math.max(derecha.y1, derecha.y2))]).toEqual([334, 4, 208]);
  });

  it('ventana 297 × 109 a 20 de los lados y 70 del bajo; cristal 301 × 113', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    expect(caja(g.ventana)).toEqual([21, 74, 318, 183]);
    expect(g.cristal).toEqual({ ancho: 301, alto: 113 });
  });

  it('E.T. en PVC suma 6,5', () => {
    const g = geometriaFaldon({ ...AR2602384B, ventana: null }, { esPvc: true });
    expect(r(g.caja.alto)).toBe(214.5);
  });

  it('lateral MFI: pared a la izquierda, arriba inclinado y aumento perpendicular', () => {
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 260, alturaAtras: 385, alturaDelante: 257 }, { esPvc: false });
    expect(caja(g.terminado)).toEqual([4, 4, 264, 389]);
    expect(r(g.caja.ancho)).toBe(268);
    // borde de arriba inclinado: la esquina de arriba-izquierda sube 6 / cos(θ), θ = atan(128 / 260)
    const theta = Math.atan2(385 - 257, 260);
    expect(r(g.caja.alto)).toBe(r(4 + 385 + 6 / Math.cos(theta) + 4 * Math.tan(theta)));
  });

  it('lateral MFD: la pared queda a la derecha', () => {
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 260, alturaAtras: 385, alturaDelante: 257 }, { esPvc: false });
    const t = g.terminado;
    expect(r(Math.max(...t.filter((p) => p[0] > 200).map((p) => p[1])))).toBe(389);
  });

  it('frontal con alturas distintas: arriba horizontal, bajo inclinado', () => {
    const g = geometriaFaldon({ tipo: 'FRONTAL', frente: 282, alturaIzq: 208, alturaDer: 212 }, { esPvc: false });
    const ys = g.terminado.map((p) => r(p[1]));
    expect(new Set(ys.filter((y) => y > 100)).size).toBe(1);
  });
});
