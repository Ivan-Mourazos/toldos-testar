import { describe, expect, it } from 'vitest';
import { archivoCortePuertas, generarCortePuertas } from './corte.ts';
import { claveRollo } from './largosRollo.ts';
import { metrosPorOf } from './metrosPorOf.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { columnasDeFilas } from './repartoCorte.ts';
import { bloquesDelCorte, repartirBloques } from './repartoRollos.ts';
import { renderizarPaginasDxf } from '../cadPaginas/renderDxfSvg.ts';
import { cortesDelDxf } from '../cadPaginas/cortesDxf.ts';
import { pedido5997 } from './__fixtures__/pedido5997.ts';
import type { CortePuertas, PedidoPuertas } from './tipos.ts';

const LONA = 'LAC900 GRIS 9006';
const conLargo = (metros: number, material = LONA): PedidoPuertas => ({ ...pedido5997(), largosRollo: { [claveRollo(material, 3000)]: metros } });
const cortar = (p: PedidoPuertas) => generarCortePuertas(p, { ofStockSacos: '0230811' });
const deLona = (cortes: CortePuertas[], material = LONA) => cortes.filter(c => c.material === material && c.opcion === 'principal');
const propias = (cortes: CortePuertas[]) => cortes.flatMap(c => c.colocadas).filter(t => !t.pieza.id.startsWith('stock-')).map(t => t.pieza.id).sort();
const rectangulos = (c: CortePuertas) => c.colocadas.map(t => ({ x: t.x, y: t.y,
  w: 10 * (t.girada ? t.pieza.alto : t.pieza.ancho), h: 10 * (t.girada ? t.pieza.ancho : t.pieza.alto) }));
const enteros = (c: CortePuertas, limite: number) => {
  const rs = rectangulos(c);
  expect(c.largo).toBeLessThanOrEqual(limite + .001);
  for (const [i, r] of rs.entries()) {
    expect(r.x).toBeGreaterThanOrEqual(-.001); expect(r.y).toBeGreaterThanOrEqual(-.001);
    expect(r.x + r.w).toBeLessThanOrEqual(c.largo + .001); expect(r.y + r.h).toBeLessThanOrEqual(c.anchoRollo + .001);
    for (const q of rs.slice(i + 1)) expect(r.x < q.x + q.w - .01 && q.x < r.x + r.w - .01 && r.y < q.y + q.h - .01 && q.y < r.y + r.h - .01).toBe(false);
  }
  for (const l of c.entidades.lineas) expect(Math.max(l.x1, l.x2)).toBeLessThanOrEqual(limite + .001);
};

describe('bloques del corte', () => {
  it('separa por donde no se parte ninguna pieza', () => {
    expect(bloquesDelCorte([{ x: 0, w: 10 }, { x: 0, w: 6 }, { x: 6, w: 8 }, { x: 14, w: 5 }]))
      .toEqual([{ x: 0, largo: 14, piezas: [0, 1, 2] }, { x: 14, largo: 5, piezas: [3] }]);
  });
  it('llena los primeros rollos y deja el sobrante en el último', () => {
    const rollos = repartirBloques([10, 9, 8, 7, 6, 5], 20)!;
    const sumas = rollos.map(r => r.reduce((s, i) => s + [10, 9, 8, 7, 6, 5][i], 0));
    expect(rollos.flat().sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(sumas).toHaveLength(3);
    expect(sumas).toEqual([...sumas].sort((a, b) => b - a));
    expect(sumas[0]).toBe(20);
  });
  it('no reparte si un bloque no entra en el rollo', () => expect(repartirBloques([10, 30], 20)).toBeNull());
});

describe('largo del rollo (AR2605997)', () => {
  it('sin poner nada, el corte no tiene límite y sale como siempre', () => {
    const [c, ...mas] = deLona(cortar(pedido5997()).cortes);
    expect(mas).toHaveLength(0);
    expect(c.largo).toBeCloseTo(104660, 3);
    expect(c.tramoRollo).toBeUndefined();
    expect(cortar({ ...pedido5997(), largosRollo: {} })).toEqual(cortar(pedido5997()));
  });
  it('con rollos de 30 m, cuatro rollos sin gastar un metro más y con todas las piezas', () => {
    const { cortes, archivo } = cortar(conLargo(30));
    const rollos = deLona(cortes);
    expect(rollos.map(c => c.tramoRollo)).toEqual([1, 2, 3, 4].map(numero => ({ numero, total: 4 })));
    for (const c of rollos) enteros(c, 30000);
    expect(rollos.reduce((s, c) => s + c.largo, 0)).toBeLessThanOrEqual(104660.001);
    expect(propias(rollos)).toEqual(propias(deLona(cortar(pedido5997()).cortes)));
    // El sobrante, junto en el último.
    expect(rollos[0].largo).toBeGreaterThan(28000);
    expect(rollos.at(-1)!.largo).toBe(Math.min(...rollos.map(c => c.largo)));
    expect(archivo).not.toBeNull();
  });
  it('cada rollo lleva su rótulo, junto al material', () => {
    const rollos = deLona(cortar(conLargo(30)).cortes);
    rollos.forEach((c, i) => {
      const metros = (c.largo / 1000).toFixed(2).replace('.', ',');
      expect(c.entidades.textos.map(t => t.valor)).toContain(`${LONA} · ROLLO ${i + 1} DE 4 · ${metros} M`);
      expect(c.entidades.textos.map(t => t.valor)).toContain('CORTAR POR EL REVÉS');
    });
  });
  it.each([12, 18, 22.5, 45, 60, 104])('ningún rollo pasa de %s m', metros => {
    const rollos = deLona(cortar(conLargo(metros)).cortes);
    for (const c of rollos) enteros(c, metros * 1000);
    expect(propias(rollos)).toEqual(propias(deLona(cortar(pedido5997()).cortes)));
    expect(rollos.length).toBeLessThanOrEqual(Math.ceil(104.66 / metros) + (metros < 20 ? 1 : 0));
  });
  it('si el corte cabe en el rollo no cambia nada', () => {
    expect(cortar(conLargo(105)).cortes).toEqual(cortar(pedido5997()).cortes);
  });
  it('solo parte la lona que tiene el largo puesto', () => {
    const { cortes } = cortar(conLargo(5, 'LAC900 GRIS 7038'));
    expect(deLona(cortes)).toHaveLength(1);
    const entradas = deLona(cortes, 'LAC900 GRIS 7038');
    expect(entradas).toHaveLength(1);
  });
  it('una pieza más larga que el rollo se avisa y no sale el archivo', () => {
    const { avisos, archivo } = cortar(conLargo(2));
    const errores = avisos.filter(a => a.nivel === 'error');
    expect(errores).toHaveLength(1);
    expect(errores[0].texto).toMatch(/^LAC900 GRIS 9006: .*no cabe.*rollo de 2 m/);
    expect(archivo).toBeNull();
  });
  it('el saco de dos puertas iguales, en la misma lona, conserva su «X2» al repartir', () => {
    const una = pedido5997().elementos[1].input;
    const negras: PedidoPuertas = { ...pedido5997(), elementos: ['a', 'b'].map(id => ({ id, input: { ...una, color: 'NEGRO', materialSaco: 'LAC900 NEGRO' } })) };
    const veces = (p: PedidoPuertas) => deLona(cortar(p).cortes, 'LAC900 NEGRO').flatMap(c => c.colocadas)
      .filter(t => t.pieza.clase === 'saco' && !t.pieza.id.startsWith('stock-')).map(t => t.pieza.multiplicador);
    const partido: PedidoPuertas = { ...negras, largosRollo: { [claveRollo('LAC900 NEGRO', 3000)]: 8 } };
    expect(deLona(cortar(partido).cortes, 'LAC900 NEGRO').length).toBeGreaterThan(1);
    expect(veces(negras)).toEqual([2]);
    expect(veces(partido)).toEqual([2]);
  });
  it('los metros por OF suman todos los rollos', () => {
    const { cortes } = cortar(conLargo(30));
    const suma = [...metrosPorOf(cortes, LONA).values()].reduce((s, v) => s + v, 0);
    expect(suma).toBe(deLona(cortes).reduce((s, c) => s + Math.round(c.largo / 10), 0));
  });
  it('en el DXF los rollos van uno debajo de otro, desde el principio', () => {
    const { entidades } = archivoCortePuertas('X', deLona(cortar(conLargo(30)).cortes));
    const xs = entidades.lineas.flatMap(l => [l.x1, l.x2]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-.001);
    expect(Math.max(...xs)).toBeLessThanOrEqual(30000.001);
  });
});

describe('los rollos en la hoja (Iván, 22/12/2026: «el corte se ve muy apretado»)', () => {
  const plano = (metros: number) => escribirPlanoPuertas({ pedido: conLargo(metros), ofStockSacos: '0230811',
    cabecera: { cliente: 'PORTANOVA', tecnico: '', revisor: '', fecha: '2026-12-22' } });
  it('reparte las filas en columnas seguidas y de alto parecido', () => {
    const filas = [400, 300, 200, 100].map(y1 => ({ x0: 0, x1: y1, y0: y1 - 90, y1 }));
    expect(columnasDeFilas(filas).map(c => c.length)).toEqual([1, 2, 3]);
    expect(columnasDeFilas(filas)[1]).toEqual([{ x0: 0, x1: 400, y0: 210, y1: 400 }, { x0: 0, x1: 200, y0: 10, y1: 200 }]);
    expect(columnasDeFilas([])).toEqual([]);
  });
  it('con 30 m y con 18 m los rótulos de los rollos salen todos, derechos', () => {
    for (const [metros, rollos] of [[30, 4], [18, 7]]) {
      const { svg } = renderizarPaginasDxf(plano(metros))[0];
      for (let i = 1; i <= rollos; i++) {
        const rotulo = svg.match(new RegExp(`<g [^>]*><text[^>]*><tspan[^>]*>[^<]*ROLLO ${i} DE ${rollos} `))?.[0];
        expect(rotulo, `rollo ${i} de ${rollos}`).toBeDefined();
        expect(rotulo).not.toMatch(/rotate\(-?(90|270)/);
      }
    }
  }, 20_000);
  it('en el corte del plano, el que va a la máquina, siguen uno debajo de otro', () => {
    const [corte, ...mas] = cortesDelDxf(plano(18));
    expect(mas).toEqual([]);
    expect(corte.medidasMm!.ancho).toBeLessThan(18_300);
  }, 20_000);
});
