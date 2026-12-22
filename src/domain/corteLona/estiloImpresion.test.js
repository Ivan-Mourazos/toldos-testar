import { describe, expect, it } from 'vitest';
import { generarCorteLona } from './index.js';
import { pedidoFaldon } from './fixtures/pedidoFaldon.js';
import { htmlPresentaciones, leerPlanoTexto, presentacionesDxf, svgPrimitivas } from '../../flujoDwg/planoDxf.js';

const { dxf } = generarCorteLona(pedidoFaldon(), { ofStockSacos: '0230811' }).plano[0];
const capa = nombre => {
  const r = dxf.replace(/\r\n/g, '\n').split(/\n {2}0\n(?=LAYER\n)/).find(r => r.includes(`\n  2\n${nombre}\n`));
  return { color: Number(/\n 62\n([^\n]+)/.exec(r)[1]), grosor: Number(/\n370\n([^\n]+)/.exec(r)[1]) };
};

describe('los planos en pantalla y en papel', () => {
  it('en el CAD, notas en negro y cotas en naranja, sin tocar el verde del cutter; el contorno se imprime más grueso que lo demás', () => {
    expect(capa('texto').color).toBe(7);
    expect(capa('cotas').color).toBe(30);
    expect(capa('CUTTER').color).toBe(112);
    for (const c of ['DISCO1', 'corte']) expect(capa(c).grosor, c).toBe(30);
    for (const c of ['texto', 'cotas', 'curv', 'ROTULADOR', 'CUTTER']) expect(capa(c).grosor, c).toBe(13);
    expect(dxf).toContain('Monochrome.ctb');
    expect(dxf).not.toContain('COLOR.ctb');
  });
  it('en la vista previa hay color y en el PDF que se imprime, solo negro con dos grosores', () => {
    const hoja = presentacionesDxf(dxf, leerPlanoTexto(dxf))[0];
    const colores = html => new Set([...html.matchAll(/(?:stroke|fill)="(#[0-9a-f]+)"/g)].map(m => m[1]));
    expect(colores(svgPrimitivas(hoja.primitivas))).toContain('#e67200');
    const papel = htmlPresentaciones(dxf);
    expect([...colores(papel)]).toEqual(['#000']);
    expect(papel).toContain('stroke-width="0.3"');
    expect(papel).toContain('style="stroke-width:0.13"');
  });
});
