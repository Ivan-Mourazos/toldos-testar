import { describe, expect, it } from 'vitest';
import { leerPlanoTexto } from '../../flujoDwg/planoDxf.js';
import { calcBaqueton } from '../calc/baqueton.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import AR2605071 from './__fixtures__/AR2605071.json' with { type: 'json' };
import { generarCorteRemolques } from './index.js';

// Un solo baquetón del AR2605071, con el cliente y los ollaos que se pidan.
const pedido = ({ cliente = 'GENERAL', modoOllaos } = {}) => {
  const p = structuredClone(AR2605071);
  const [el] = p.elementos;
  el.input = { ...el.input, clienteEspecifico: cliente, cantidad: 1, ...(modoOllaos ? { modoOllaos } : {}) };
  el.result = calcBaqueton(el.input, DEFAULT_PARAMS);
  p.elementos = [el];
  return p;
};
const plano = (p) => leerPlanoTexto(generarCorteRemolques(p).archivo.plano.dxf).modelo;
const textos = (m) => m.filter((e) => e.tipo === 'texto');
const esquinas = (m) => textos(m).filter((t) => t.valor.includes('CERRAR') && t.valor.includes('ESQUINA'));
// El centro del hecho: donde va la letra del baquetón.
const centro = (m) => textos(m).find((t) => t.valor === 'A1').punto;

describe('dibujo de confección del baquetón: bastillas y esquinas (Iván, 10/12/2026)', () => {
  it('dice la bastilla de cada borde y pone CERRAR ESQUINA en las cuatro esquinas', () => {
    const m = plano(pedido());
    expect(textos(m).filter((t) => t.valor === 'B.N. (3) + OLLAOS')).toHaveLength(4);
    const [cx, cy] = centro(m);
    const cuadrantes = esquinas(m).map((t) => `${t.punto[0] < cx ? 'delante' : 'detrás'}-${t.punto[1] < cy ? 'abajo' : 'arriba'}`);
    expect(cuadrantes.sort()).toEqual(['delante-abajo', 'delante-arriba', 'detrás-abajo', 'detrás-arriba']);
  });

  it('sin ollaos, la bastilla no los pide', () => {
    const m = plano(pedido({ modoOllaos: 'SIN OLLAOS' }));
    expect(textos(m).filter((t) => t.valor === 'B.N. (3)')).toHaveLength(4);
    expect(textos(m).some((t) => t.valor.includes('OLLAOS') && t.valor.startsWith('B.N.'))).toBe(false);
  });

  it('en Hijos de Pedro López la parte de detrás baja más y sus esquinas no se cierran', () => {
    const p = pedido({ cliente: 'HIJOS DE PEDRO LOPEZ' });
    expect(p.elementos[0].result.baquetonTrasero).toBe(20);
    const m = plano(p);
    const [cx] = centro(m);
    const cerrar = esquinas(m);
    expect(cerrar).toHaveLength(2);
    expect(cerrar.every((t) => t.punto[0] < cx)).toBe(true);
    // El terminado de detrás, con lo que baja de verdad: 20 y no los 10 de los laterales.
    const arriba = m.filter((e) => e.tipo === 'cota' && e.capa === 'cotas').map((c) => c.valor ?? c.medida);
    expect(arriba).toContain(20);
  });
});
