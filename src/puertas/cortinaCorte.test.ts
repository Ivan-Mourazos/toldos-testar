import { expect, it, vi } from 'vitest';
import { cortina5591A, cortina5591B, cortina5863A, cortina5863B } from './__fixtures__/cortinas.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { generarCortePuertas } from './corte.ts';
import * as cortina from './cortina.ts';

it('05591: A1, A2, B1 y B2 en el rollo de 250 sin pasar de los 4,23 m de Jaime', () => {
  const { cortes, archivo } = generarCortePuertas(pedidoDe('AR2605591', cortina5591A(), cortina5591B()));
  const principal = cortes.filter(c => c.opcion === 'principal');
  expect(principal).toHaveLength(1);
  expect(principal[0].anchoRollo).toBe(2500);
  expect(principal[0].largo).toBe(4230);
  expect(principal[0].colocadas.map(c => [c.pieza.ancho, c.pieza.alto, c.girada]).sort()).toEqual([
    [153.5, 250, false], [153.5, 250, false], [153.5, 58, true], [153.5, 58, true],
  ]);
  const textos = archivo!.entidades.textos.map(t => t.valor);
  expect(textos).toContain('CORTAR POR EL DERECHO');
  for (const codigo of ['A1', 'A2', 'B1', 'B2']) expect(textos.some(t => t.startsWith(codigo))).toBe(true);
  // Mininúmeros del empate: dos en la lona y dos en la tira de cada cortina.
  const mininumeros = archivo!.entidades.textos.filter(t => t.capa === 'ROTULADOR' && /^[ab]1$/.test(t.valor)).map(t => t.valor);
  expect(mininumeros.sort()).toEqual(['a1', 'a1', 'a1', 'a1', 'b1', 'b1', 'b1', 'b1']);
  expect(archivo!.entidades.circulos.filter(c => c.capa === 'ROTULADOR')).toHaveLength(14);
});

it('05863: dos lonas de 382 con empate en el rollo de 250', () => {
  const { cortes } = generarCortePuertas(pedidoDe('AR2605863', cortina5863A(), cortina5863B()));
  const c = cortes.find(x => x.opcion === 'principal')!;
  expect(c.entidades.textos.map(t => t.valor)).toContain('CORTAR POR EL DERECHO');
  expect([c.anchoRollo, c.largo]).toEqual([2500, 11460]);
  expect(c.colocadas.map(x => [x.pieza.nombre, x.pieza.ancho, x.pieza.alto]).sort()).toEqual([
    ['Lona', 382, 250], ['Lona', 382, 250], ['Tira del empate', 382, 82.5], ['Tira del empate', 382, 82.5]]);
});

it('gira la cara de todo el rollo si hay una raya o letra grande y mantiene el alzado por el derecho', () => {
  const calcular = cortina.calcularCortina;
  const espia = vi.spyOn(cortina, 'calcularCortina').mockImplementation(p => {
    const resultado = calcular(p);
    if (p === a) {
      const pieza = resultado.piezas.find(x => x.nombre === 'Lona')!;
      pieza.marcas.push([10, 20, 40, 60]);
      pieza.textos.push({ x: 25, y: 80, valor: 'MARCA' });
    }
    return resultado;
  });
  const a = cortina5591A(), b = cortina5591B();
  try {
    const { cortes, resultados } = generarCortePuertas(pedidoDe('AR2605591', a, b));
    const corte = cortes[0];
    expect(corte.entidades.textos.map(t => t.valor)).toContain('CORTAR POR EL REVÉS');
    expect(corte.entidades.lineas).toContainEqual({ capa: 'ROTULADOR', x1: 1435, y1: 200, x2: 1135, y2: 600 });
    expect(corte.entidades.textos).toContainEqual(expect.objectContaining({ capa: 'ROTULADOR', valor: 'MARCA', x: 1285, y: 800 }));
    expect(corte.entidades.circulos).toContainEqual({ capa: 'ROTULADOR', x: 1420, y: 70, r: 2.5 });
    expect(corte.entidades.circulos).toContainEqual({ capa: 'ROTULADOR', x: 1650, y: 70, r: 2.5 });
    expect(resultados[0].piezas.find(x => x.nombre === 'Lona')?.marcas).toEqual([[10, 20, 40, 60]]);
  } finally {
    espia.mockRestore();
  }
});

it('deja la lona entera cuando la caída cortada cabe en el rollo', () => {
  const lona = { ...cortina5591A(), alto: 244 };
  const { cortes } = generarCortePuertas(pedidoDe('AR2605591', lona));
  expect(cortes[0].colocadas.map(c => [c.pieza.ancho, c.pieza.alto])).toEqual([[153.5, 250]]);
});

it('los avisos de una cortina hablan de la lona, no de una puerta', () => {
  const { avisos } = generarCortePuertas(pedidoDe('AR2605591', { ...cortina5591A(), confirmada: false }));
  expect(avisos.some(a => a.texto.startsWith('Lona 1: '))).toBe(true);
  expect(avisos.some(a => a.texto.startsWith('Puerta'))).toBe(false);
});
