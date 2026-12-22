import { expect, it } from 'vitest';
import * as casos from '../casos.ts';
import { nuevaPiscina } from '../pedido.ts';
import type { FichaPiscina } from '../tipos.ts';
import { vistaPiscinas } from './vista.ts';

const vista = (...fichas: FichaPiscina[]) => vistaPiscinas({ tecnico: 'IVÁN', cabecera: { cliente: 'CLIENTE DE PRUEBA', fecha: '2026-12-22' },
  pedido: { schemaVersion: 1, kind: 'piscinas', orderCode: 'AR.26.05269', elementos: fichas.map((input, i) => ({ id: `l${i}`, input: { ...input, of: '0234001' } })) } });

it('da la hoja del DWG con el corte, los empates y el cajetín', () => {
  const { hojas, lonas: [l] } = vista(casos.AR2605269);
  expect(hojas).toHaveLength(1);
  expect(hojas[0].id).toBe('l0');
  for (const texto of ['CORTE', 'CÓMO SE EMPATAN LOS PAÑOS', 'CLIENTE DE PRUEBA', '0234001']) expect(hojas[0].svg).toContain(texto);
  expect(l).toMatchObject({ letra: 'A', repartos: [{ ml: 17.52 }, { ml: 19.04 }] });
  expect(l.lados.map(Math.round)).toEqual([867, 467, 867, 467]);
  expect(l.materiales.find(m => m.codigo === 'PIQUETACIN25MM4,')?.cantidad).toBe(40);
});

it('una lona sin medidas no tiene hoja ni materiales y no cambia la letra de las demás', () => {
  const { hojas, lonas } = vista(nuevaPiscina(), casos.AR2605710);
  expect(hojas.map(h => h.id)).toEqual(['l1']);
  expect(lonas.map(l => [l.letra, l.materiales.length > 0])).toEqual([['A', false], ['B', true]]);
  expect(lonas[0].avisos.length).toBeGreaterThan(0);
});

it.each<[string, FichaPiscina]>([
  ['sin lona elegida', { ...casos.AR2605269, lona: { codigo: '', nombre: '', rollo: 0 } }],
  ['con la rejilla fuera', { ...casos.AR2605269, rejilla: { ancho: 30, largo: 2000, lado: 0, distancia: 50, material: 'PANPISCINA' } }],
  ['con la rejilla sin medidas', { ...casos.AR2605269, rejilla: { ancho: 0, largo: 0, lado: 0, distancia: 0, material: 'PANPISCINA' } }],
  ['con una medida imposible', { ...casos.AR2605710, forma: { tipo: 'poligono', lados: [100, 100, 900], diagonales: [] } }],
  ['con un lado diminuto', { ...casos.AR2605269, forma: { tipo: 'rectangulo', largo: 800, ancho: 1 } }],
  ['con goma', { ...casos.AR2605269, amarre: { tipo: 'goma', distancia: 50, diametro: 10, metros: 30, ganchos: 12 } }],
])('a medio rellenar contesta sin fallar: %s', (_n, ficha) => {
  expect(vista(ficha).lonas).toHaveLength(1);
});
