import { describe, expect, it } from 'vitest';
import { generarCorteLona } from './index.js';
import { AZUL_VENTANA, COLOR_BLANCO, MENTA } from './estiloImpresion.js';
import { pedidoFaldon } from './fixtures/pedidoFaldon.js';
import pedidoCortina from './fixtures/AR2605193-pedido.json' with { type: 'json' };
import remolqueConVentana from '../../remolques/corte/__fixtures__/AR2604412.json' with { type: 'json' };
import { generarCorteRemolques } from '../../remolques/corte/index.js';
import { pedidoDe } from '../../puertas/__fixtures__/ejemplos.ts';
import { puertaPlanoReal } from '../../puertas/__fixtures__/planosReales.ts';
import { escribirPlanoPuertas } from '../../puertas/plano.ts';
import { htmlPresentaciones, leerPlanoTexto, presentacionesDxf, svgPrimitivas } from '../../flujoDwg/planoDxf.js';

const { dxf } = generarCorteLona(pedidoFaldon(), { ofStockSacos: '0230811' }).plano[0];
const puerta = escribirPlanoPuertas({ pedido: pedidoDe('AR2605036', puertaPlanoReal('AR2605036')), cabecera: { cliente: 'PORTANOVA', tecnico: 'IVÁN', revisor: '', fecha: '2026-10-22' } });
const capa = (plano, nombre) => {
  const r = plano.replace(/\r\n/g, '\n').split(/\n {2}0\n(?=LAYER\n)/).find(r => r.includes(`\n  2\n${nombre}\n`));
  return { color: Number(/\n 62\n([^\n]+)/.exec(r)[1]), grosor: Number(/\n370\n([^\n]+)/.exec(r)[1]) };
};
const coloresDe = (plano, filtro) => [...new Set(leerPlanoTexto(plano).modelo.filter(filtro).map(p => p.color))];

describe('los planos en pantalla y en papel', () => {
  it.each([['toldos', dxf], ['puertas', puerta]])('en el CAD de %s, los colores de la oficina con el cutter en menta', (_n, plano) => {
    expect(capa(plano, 'texto').color).toBe(106);
    expect(capa(plano, 'cotas').color).toBe(3);
    expect(capa(plano, 'ROTULADOR').color).toBe(1);
    expect(capa(plano, 'CUTTER').color).toBe(MENTA);
    for (const c of ['DISCO1', 'corte']) expect(capa(plano, c).grosor, c).toBe(30);
    for (const c of ['cotas', 'curv', 'CUTTER']) expect(capa(plano, c).grosor, c).toBe(18);
    for (const c of ['texto', 'ROTULADOR']) expect(capa(plano, c).grosor, c).toBe(13);
    expect(plano).toContain('zwcad.ctb');
    expect(plano).not.toMatch(/COLOR\.ctb|Monochrome\.ctb/);
  });
  it('las ventanas van en azul: el hueco de la puerta, el cristal de la cortina y la ventana del remolque', () => {
    expect(coloresDe(puerta, p => p.capa === 'curv')).toEqual([AZUL_VENTANA]);
    expect(coloresDe(puerta, p => p.capa === 'corte (vent)')).toEqual([5]);
    const cortina = generarCorteLona(pedidoCortina, { ofStockSacos: '0230811' }).plano[0].dxf;
    expect(coloresDe(cortina, p => p.capa === 'ejes')).toEqual([AZUL_VENTANA]);
    expect(coloresDe(cortina, p => p.capa === 'DISCO1').sort()).toEqual([AZUL_VENTANA, 7]);
    const remolque = leerPlanoTexto(generarCorteRemolques(remolqueConVentana).archivo.plano.dxf).modelo;
    // Cuatro lados en el dibujo; en el corte la ventana sigue siendo una marca de rotulador, en rojo.
    expect(remolque.filter(p => p.capa === 'ROTULADOR' && p.color === AZUL_VENTANA)).toHaveLength(4);
  });
  it('la vista previa y el PDF llevan los mismos colores, y el PDF el grosor de cada capa', () => {
    const colores = html => new Set([...html.matchAll(/(?:stroke|fill)="(#[0-9a-f]+)"/g)].map(m => m[1]));
    const vista = colores(presentacionesDxf(puerta).map(h => svgPrimitivas(h.primitivas)).join(''));
    const papel = htmlPresentaciones(puerta);
    expect(colores(papel)).toEqual(vista);
    for (const c of [1, 3, 5, 7, 106, MENTA, AZUL_VENTANA]) expect(vista, String(c)).toContain(COLOR_BLANCO[c]);
    expect(papel).toContain('stroke-width="0.3"');
    expect(papel).toContain('stroke-width="0.18"');
    expect(papel).toContain('style="stroke-width:0.13"');
  });
  it('impresos en blanco y negro, ningún color se queda en un gris claro y la letra es casi negra', () => {
    const gris = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(COLOR_BLANCO[c].slice(i, i + 2), 16)); return .299 * r + .587 * g + .114 * b; };
    expect(gris(106)).toBeLessThan(80);
    for (const c of [1, 3, 5, 6, 23, MENTA, AZUL_VENTANA]) expect(gris(c), String(c)).toBeLessThan(120);
  });
});
