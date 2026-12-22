import { describe, expect, it } from 'vitest';
import type { EntidadDxf } from '../tipos.ts';
import { cajaDudosa } from './cajaDudosa.ts';
import { preparar } from './index.ts';
import { dxfPrueba } from './pruebaDxf.ts';

type Pares = EntidadDxf['pairs'];
const punto = (c: number, x: number, y: number, z = 0): Pares =>
  [[c, String(x)], [c + 10, String(y)], [c + 20, String(z)]];
const elipse = (x: number): Pares =>
  [...punto(10, x, 2), ...punto(11, 0, 0, 4), ...punto(210, 0, 1, 0), [40, '1']];
const imagen = (x: number): Pares =>
  [...punto(10, x, 2), ...punto(11, -1, 0), ...punto(12, 0, 1), [13, '8'], [23, '1']];
const cara = (x: number): Pares => [
  ...punto(10, x, 1), ...punto(11, x + 1, 1), ...punto(12, x, 2), ...punto(13, x, 2),
];
const helice = (x: number): Pares => [
  [100, 'AcDbSpline'], [71, '1'], [72, '4'], [73, '2'],
  [40, '0'], [40, '0'], [40, '1'], [40, '1'], ...punto(10, x, 1), ...punto(10, x + 1, 2),
  [100, 'AcDbHelix'], ...punto(10, x, 1), ...punto(11, x + 1, 1), ...punto(12, 0, 0, 1),
  [40, '1'], [41, '2'], [42, '1'],
];

function prepararCon(type: string, pairs: Pares) {
  const serializar = (tipo: string, datos: Pares) => [[0, tipo], ...datos].flat().join('\n');
  const marco = serializar('LWPOLYLINE', [[8, '0'], [70, '1'], [90, '4'],
    ...punto(10, 0, 0), ...punto(10, 10, 0), ...punto(10, 10, 5), ...punto(10, 0, 5)]);
  const corte = serializar('LINE', [[8, 'DISCO1'], ...punto(10, 1, 1), ...punto(11, 4, 1)]);
  return preparar(dxfPrueba({ entidades: [marco, corte, serializar(type, [[8, 'DISCO1'], ...pairs])] }),
    { origen: 'dwg', tabla: {}, decisiones: { cruces: 'incluir' } });
}

describe('envolventes de dudas junto al marco', () => {
  it.each([
    ['ELLIPSE', elipse], ['TRACE', cara], ['3DFACE', cara], ['HELIX', helice],
  ] as const)('descarta %s fuera del marco', (type, datos) => {
    expect(prepararCon(type, datos(900)).listo).toBe(true);
  });

  it.each([
    ['ELLIPSE', elipse], ['TRACE', cara], ['3DFACE', cara], ['HELIX', helice],
  ] as const)('conserva la duda %s dentro del marco', (type, datos) => {
    expect(prepararCon(type, datos(5)).dudas.map(d => d.tipo)).toContain(type);
  });

  it('conserva una elipse inclinada cuyo centro queda fuera y cuyo eje menor entra', () => {
    expect(prepararCon('ELLIPSE', elipse(12)).dudas.map(d => d.tipo)).toContain('ELLIPSE');
    expect(cajaDudosa({ type: 'ELLIPSE', pairs: elipse(12) })).toEqual({ x0: 8, x1: 16, y0: 2, y1: 2 });
  });

  it('incluye el cuerpo de IMAGE aunque la inserción quede fuera, también en un bloque girado', () => {
    expect(cajaDudosa({ type: 'IMAGE', pairs: imagen(14) })).toEqual({ x0: 6, x1: 14, y0: 2, y1: 3 });
    expect(cajaDudosa({ type: 'WIPEOUT', pairs: imagen(900), transformacion: [0, 1, -1, 0, 0, 0] }))
      .toEqual({ x0: -3, x1: -2, y0: 892, y1: 900 });
  });

  it('incluye el contorno explícito de WIPEOUT aunque rebase el rectángulo de píxeles', () => {
    const pairs: Pares = [...imagen(14), [71, '1'], [91, '2'], [14, '-0.5'], [24, '-0.5'], [14, '10.5'], [24, '0.5']];
    expect(cajaDudosa({ type: 'WIPEOUT', pairs })).toEqual({ x0: 3, x1: 14, y0: 2, y1: 3 });
  });

  it('lleva a planta los cuatro vértices OCS y el espesor de TRACE', () => {
    const pairs: Pares = [...cara(900), ...punto(210, 1, 0, 0), [39, '8']];
    expect(cajaDudosa({ type: 'TRACE', pairs })).toEqual({ x0: 0, x1: 8, y0: 900, y1: 901 });
  });

  it.each([2, 900])('mide todos los bucles poligonales del HATCH en x=%s', x => {
    const bucle = (desplazamiento: number): Pares => [
      [92, '2'], [72, '0'], [73, '1'], [93, '3'],
      [10, String(x + desplazamiento)], [20, '1'], [10, String(x + desplazamiento + 1)], [20, '1'],
      [10, String(x + desplazamiento)], [20, '2'], [97, '0'],
    ];
    const pairs: Pares = [...punto(10, 0, 0), [91, '2'], ...bucle(0), ...bucle(3), [75, '0']];
    expect(cajaDudosa({ type: 'HATCH', pairs })).toEqual({ x0: x, x1: x + 4, y0: 1, y1: 2 });
    expect(cajaDudosa({ type: 'HATCH', pairs: pairs.filter(([c, v]) => c !== 92 || v !== '2') })).toBeNull();
  });

  it.each([2, 900])('mide la geometría del bloque de la cota en x=%s', x => {
    const bloques: EntidadDxf[] = [
      { type: 'BLOCK', pairs: [[2, '*D1'], ...punto(10, 0, 0)] },
      { type: 'LINE', pairs: [...punto(10, x, 1), ...punto(11, x + 2, 2)] },
      { type: 'ENDBLK', pairs: [] },
    ];
    const cota: EntidadDxf = { type: 'ARC_DIMENSION', pairs: [[2, '*D1'], ...punto(10, 500, 7)] };
    expect(cajaDudosa(cota, bloques)).toEqual({ x0: x, x1: x + 2, y0: 1, y1: 2 });
    expect(cajaDudosa(cota)).toBeNull();
  });

  it.each([2, 900])('mide el ancho y la altura del VIEWPORT en x=%s', x => {
    const pairs: Pares = [...punto(10, x, 2), [40, '2'], [41, '4']];
    expect(cajaDudosa({ type: 'VIEWPORT', pairs })).toEqual({ x0: x - 1, x1: x + 1, y0: 0, y1: 4 });
    expect(cajaDudosa({ type: 'VIEWPORT', pairs: [...pairs, [340, 'AF']] })).toBeNull();
  });

  it.each([12, 900])('incluye la extensión del atributo alineado con ancla en x=%s', x => {
    const pairs: Pares = [[1, 'Texto'], [40, '1'], [74, '1'], ...punto(10, x, 2), ...punto(11, x, 2)];
    const caja = cajaDudosa({ type: 'ATTDEF', pairs });
    expect(caja).not.toBeNull();
    expect(caja!.x0 < 10).toBe(x === 12);
  });

  it.each([12, 900])('incluye la extensión del MTEXT con medidas en x=%s', x => {
    const pairs: Pares = [[1, 'Texto'], [40, '1'], [42, '3'], [43, '2'], ...punto(10, x, 2)];
    const caja = cajaDudosa({ type: 'MTEXT', pairs });
    expect(caja).not.toBeNull();
    expect(caja!.x0 < 10).toBe(x === 12);
  });

  it.each(['XLINE', 'RAY'])('mantiene %s como duda aunque su origen quede fuera', type => {
    const pairs = [...punto(10, 900, 2), ...punto(11, -1, 0)];
    expect(cajaDudosa({ type, pairs })).toBeNull();
    expect(prepararCon(type, pairs).dudas.map(d => d.tipo)).toContain(type);
  });
});
