import { describe, expect, it } from 'vitest';
import { CATALOGO } from './catalogo.ts';
import { patronDePedido } from './patron.ts';
import { codigoArticulo, leerReferencia, nombreReferencia } from './referencia.ts';

describe('referencia de una bolsa por su código de RPS', () => {
  it.each([
    ['CAC45CM45CM', 'CAC45H45'], ['CAC45CM50CM', 'CAC45H50'], ['BN30CM100CM', 'BN30H100'],
    ['BR260X40:55CM', 'BR2-60X40H55'], ['CAC45CM85C', 'CAC45H85'], ['CAC25CM100C', 'CAC25H100'],
    ['BR460X30:50CM', 'BR4-60X30H50'], ['BR455X27,5:40CM', 'BR4-55X27,5H40'],
  ])('%s es %s', (codigo, nombre) => {
    expect(nombreReferencia(leerReferencia(codigo)!)).toBe(nombre);
  });
  it.each(['TRAMEX', 'BR2', 'CAC', 'BR4', 'CT25CM50CM', ''])('%s no es una bolsa de la biblioteca', codigo => {
    expect(leerReferencia(codigo)).toBeNull();
  });
});

it('cada bolsa del catálogo tiene su artículo y vuelve a ser la misma', () => {
  for (const r of CATALOGO) expect(leerReferencia(codigoArticulo(r))).toEqual(r);
});

describe('patrón según el pedido', () => {
  it('EROM y Acciona van reforzadas por el cliente', () => {
    expect(patronDePedido({ cliente: 'EROM S.L.U', textos: [] }).patron).toBe('reforzado');
    expect(patronDePedido({ cliente: 'ACCIONA GENERACION RENOVABLE S.A.', textos: [] }).patron).toBe('reforzado');
  });
  it('un pedido de Acciona a nombre de otro cliente se reconoce por su número', () => {
    const r = patronDePedido({ cliente: 'MANTEWIND SERVICIOS S.L', textos: ['SU PEDIDO Nº 3102173304\nPOR SUMINISTRO'] });
    expect(r).toEqual({ patron: 'reforzado', motivo: 'Pedido de Acciona nº 3102173304' });
  });
  it('el resto va normal, aunque lleve otro número largo', () => {
    expect(patronDePedido({ cliente: 'BATIC SYSTEM S.L', textos: ['SU PEDIDO Nº P1647-26'] }).patron).toBe('normal');
    expect(patronDePedido({ cliente: 'HINE', textos: ['PEDIDO 4531021733049'] }).patron).toBe('normal');
    expect(patronDePedido({ cliente: 'BATIC SYSTEM S.L', textos: ['SU PEDIDO Nº P1647-26', 'LOTE Z3102173304X'] }).patron).toBe('normal');
  });
});
