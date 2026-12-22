import { expect, it } from 'vitest';
import { AR2605434 } from '../casos.ts';
import { productoPiscinas } from './producto.ts';

const of = '0234001';
const lona = { ...AR2605434.lona, codigo: 'RECOVEAZCLP250' };
const pedido = (reparto: string | null) => ({
  schemaVersion: 1 as const, kind: 'piscinas' as const, orderCode: 'AR2605434',
  elementos: [{ id: 'A', input: { ...AR2605434, of, lona, reparto, materialesAMano: { RECOVEAZCLP250: 46 } } }],
});

it.each([[null, 38.91], ['corto', 44.1]] as const)('5434 con reparto %s solo pide los metros de una opción', (reparto, ml) => {
  const corte = productoPiscinas.calcular(pedido(reparto));
  expect(productoPiscinas.lineasLona(corte, [of])).toEqual([{ codigo: lona.codigo, descripcion: lona.nombre, origen: 'corte', ofs: [of], ml }]);
  expect(productoPiscinas.lineasLona(corte, ['0234002'])).toEqual([]);
  expect(productoPiscinas.lonasPorElegir(corte, [of])).toEqual([]);
});

it('los materiales de la entrega conservan las correcciones y solo incluyen artículos con código', () => {
  const p = pedido(null);
  const materiales = productoPiscinas.materiales(productoPiscinas.calcular(p), p);
  expect(materiales).toContainEqual({ of, codigo: lona.codigo, cantidad: 46, unidad: 'm' });
  expect(materiales.every(m => m.codigo)).toBe(true);
});
