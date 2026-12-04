import { expect, it } from 'vitest';
import { cortina5591A, cortina5591B, cortina5863A, cortina5863B } from './__fixtures__/cortinas.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { generarCortePuertas } from './corte.ts';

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
  for (const codigo of ['A1', 'A2', 'B1', 'B2']) expect(textos.some(t => t.startsWith(codigo))).toBe(true);
  expect(archivo!.entidades.circulos.filter(c => c.capa === 'ROTULADOR')).toHaveLength(14);
});

it('05863: dos lonas de 382 con empate en el rollo de 250', () => {
  const { cortes } = generarCortePuertas(pedidoDe('AR2605863', cortina5863A(), cortina5863B()));
  const c = cortes.find(x => x.opcion === 'principal')!;
  expect([c.anchoRollo, c.largo]).toEqual([2500, 11460]);
  expect(c.colocadas.map(x => [x.pieza.nombre, x.pieza.ancho, x.pieza.alto]).sort()).toEqual([
    ['Lona', 382, 250], ['Lona', 382, 250], ['Tira del empate', 382, 82.5], ['Tira del empate', 382, 82.5]]);
});

it('deja la lona entera cuando la caída cortada cabe en el rollo', () => {
  const lona = { ...cortina5591A(), alto: 244 };
  const { cortes } = generarCortePuertas(pedidoDe('AR2605591', lona));
  expect(cortes[0].colocadas.map(c => [c.pieza.ancho, c.pieza.alto])).toEqual([[153.5, 250]]);
});
