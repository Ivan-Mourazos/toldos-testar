import { expect, it } from 'vitest';
import { huellaDatos } from '../../flujoDwg/flujo.ts';
import { pedidoEntrega } from '../../entregas.js';
import { pedidoDe, puerta4638 } from '../__fixtures__/ejemplos.ts';
import { leerPedidoPuertas } from '../pedido.ts';
import { crearPedidoPuertas, datosParaHuellaCorte, pedidoParaEditar } from './pedido.ts';
import { pedidoDesdeGuardado } from '../../client/puertas/guardarPuertas.ts';

const pedido = pedidoDe('AR2604638', puerta4638());
const largosRollo = { 'AZUL|3000': 30.5 };
const opciones = { cabecera: { cliente: 'Prueba', fecha: '2026-12-22' },
  autoria: { technician: 'Ana', reviewer: 'Luis' }, ahora: '2026-12-22' };

it('conserva la huella histórica salvo que haya límites', () => {
  const antes = huellaDatos(pedido.elementos.map(e => e.input));
  expect(huellaDatos(datosParaHuellaCorte(pedido))).toBe(antes);
  expect(huellaDatos(datosParaHuellaCorte({ ...pedido, largosRollo: {} }))).toBe(antes);
  expect(huellaDatos(datosParaHuellaCorte({ ...pedido, largosRollo }))).not.toBe(antes);
});

it('guarda, entrega y corrige con el largo, permite quitarlo y reutiliza sin copiarlo', () => {
  const existente = crearPedidoPuertas({ ...opciones, pedido: leerPedidoPuertas({ ...pedido, largosRollo }), existente: null });
  expect(pedidoEntrega(existente).largosRollo).toEqual(largosRollo);
  const editable = pedidoParaEditar(existente);
  expect(editable.largosRollo).toEqual(largosRollo);
  expect(pedidoDesdeGuardado(existente, 'corregir', '').largosRollo).toEqual(largosRollo);
  expect(pedidoDesdeGuardado(existente, 'reutilizar', '')).not.toHaveProperty('largosRollo');
  delete editable.largosRollo;
  expect(crearPedidoPuertas({ ...opciones, pedido: editable, existente })).not.toHaveProperty('largosRollo');
});

it.each([null, [], { a: 0 }, { a: -1 }, { a: 501 }, { a: '30' }])('rechaza largos inválidos %j', valor => {
  expect(() => leerPedidoPuertas({ ...pedido, largosRollo: valor })).toThrow(/campos inválidos/);
});
