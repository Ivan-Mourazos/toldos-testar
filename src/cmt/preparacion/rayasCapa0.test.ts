import { describe, expect, it } from 'vitest';
import { leerDxf, value } from '../dxf.ts';
import { preparar, type DecisionesPreparacion } from './index.ts';
import { dxfPrueba } from './pruebaDxf.ts';

const L = (capa: string, x1: number, y1: number, x2: number, y2: number) => `0\nLINE\n8\n${capa}\n10\n${x1}\n20\n${y1}\n11\n${x2}\n21\n${y2}`;
const MARCO = '0\nLWPOLYLINE\n8\n0\n90\n4\n70\n1\n10\n-1\n20\n-1\n10\n30\n20\n-1\n10\n30\n20\n6\n10\n-1\n20\n6';
const corte = (entidades: string[], decisiones: DecisionesPreparacion = {}) =>
  preparar(dxfPrueba({ entidades: [MARCO, ...entidades] }), { origen: 'dwg', tabla: {}, decisiones });
const cortadas = (dxf: string | null, capa = 'DISCO1') => leerDxf(dxf ?? '').entities.filter(e => e.type === 'LINE' && value(e, 8) === capa)
  .map(e => Math.round(Math.hypot(+value(e, 11) - +value(e, 10), +value(e, 21) - +value(e, 20)))).sort((a, b) => a - b);

// AR2606014: el corte de arriba del paño A1 estaba en la capa 0 y la máquina no lo cortó (30/12/2026).
const PANO = [L('DISCO1', 0, 0, 0, 2.848), L('DISCO1', 3.808, 0, 3.808, 2.848)];
const ARRIBA = L('0', 0, 2.848, 3.808, 2.848);

describe('rayas de la capa 0 que cierran un paño', () => {
  it('pregunta antes de generar y enseña dónde está', () => {
    const r = corte([...PANO, ARRIBA]);
    expect(r.listo).toBe(false);
    expect(r.dxf).toBeNull();
    expect(r.pendientes.rayasCapa0).toHaveLength(1);
    const [g] = r.pendientes.rayasCapa0!;
    expect(g.mm).toBeCloseTo(3808, 3);
    expect(g.rayas).toHaveLength(1);
    expect(g.rayas[0].b.y).toBeCloseTo(2848, 3);
    // La vista sigue enseñando el corte mientras se decide (la pestaña Corte de los pedidos la usa).
    expect(r.vista).toHaveLength(2);
  });

  it('«cortar» la manda con la herramienta del paño y «orillo» la deja fuera', () => {
    const clave = corte([...PANO, ARRIBA]).pendientes.rayasCapa0![0].clave;
    const si = corte([...PANO, ARRIBA], { rayasCapa0: { [clave]: 'cortar' } });
    expect(si.pendientes.rayasCapa0).toBeUndefined();
    expect(si.listo).toBe(true);
    expect(cortadas(si.dxf)).toEqual([2848, 2848, 3808]);
    const no = corte([...PANO, ARRIBA], { rayasCapa0: { [clave]: 'orillo' } });
    expect(no.listo).toBe(true);
    expect(cortadas(no.dxf)).toEqual([2848, 2848]);
    // La que se corta ya no se cuenta como apartada.
    expect(si.avisos.some(a => /capa 0/.test(a.motivo))).toBe(false);
    expect(no.avisos.some(a => /1 elementos en la capa 0/.test(a.motivo))).toBe(true);
  });

  it('sale con la herramienta de las rayas que toca', () => {
    const cutter = PANO.map(e => e.replace('DISCO1', 'CUTTER'));
    const clave = corte([...cutter, ARRIBA]).pendientes.rayasCapa0![0].clave;
    expect(cortadas(corte([...cutter, ARRIBA], { rayasCapa0: { [clave]: 'cortar' } }).dxf, 'CUTTER')).toEqual([2848, 2848, 3808]);
  });

  it('las seguidas van en una pregunta y las de otra altura en otra (AR2606015: B1 y B2-B5)', () => {
    const lados = [0, 5.68, 11.36, 17.04].map((x, i) => L('DISCO1', x, 0, x, i === 0 ? 2.942 : 2.122));
    const r = corte([...lados, L('0', 0, 2.122, 5.68, 2.122), L('0', 11.36, 2.072, 5.68, 2.072), L('0', 11.36, 2.072, 17.04, 2.072)]);
    expect(r.pendientes.rayasCapa0!.map(g => [g.rayas.length, Math.round(g.mm)])).toEqual([[1, 5680], [2, 11360]]);
    const [a, b] = r.pendientes.rayasCapa0!;
    // Con una sola contestada sigue parado.
    expect(corte([...lados, L('0', 0, 2.122, 5.68, 2.122), L('0', 11.36, 2.072, 5.68, 2.072), L('0', 11.36, 2.072, 17.04, 2.072)],
      { rayasCapa0: { [a.clave]: 'cortar' } }).pendientes.rayasCapa0!.map(g => g.clave)).toEqual([a.clave, b.clave]);
  });

  it.each([
    ['suelta, sin tocar ningún corte', L('0', 0.5, 2, 3, 2)],
    ['toca el corte solo por un lado', L('0', 0, 2, 3, 2)],
    ['encima de una raya que ya se corta', L('0', 0, 0, 0, 2.848)],
    ['toca solo rotulador', L('0', 0.2, 1, 3.6, 1)],
  ])('no pregunta por una raya %s', (_, raya) => {
    const r = corte([...PANO, L('ROTULADOR', 0.2, 0, 0.2, 2.8), L('ROTULADOR', 3.6, 0, 3.6, 2.8), raya]);
    expect(r.pendientes.rayasCapa0).toBeUndefined();
    expect(r.listo).toBe(true);
  });

  it('no pregunta por lo que queda fuera del marco ni por el propio marco', () => {
    const fuera = [L('DISCO1', 40, 0, 40, 2), L('DISCO1', 44, 0, 44, 2), L('0', 40, 2, 44, 2)];
    expect(corte([...PANO, ...fuera]).listo).toBe(true);
    // Un paño que llega de lado a lado del marco: el borde de abajo del marco no es una raya que falte.
    expect(corte([L('DISCO1', 0, -1, 0, 2), L('DISCO1', 4, -1, 4, 2)]).listo).toBe(true);
  });
});
