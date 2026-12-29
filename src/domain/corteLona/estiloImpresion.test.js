import { describe, expect, it } from 'vitest';
import { generarCorteLona } from './index.js';
import { AZUL_VENTANA, COLOR_BLANCO, grosorCapa, MENTA } from './estiloImpresion.js';
import { pedidoFaldon } from './fixtures/pedidoFaldon.js';
import pedidoCortina from './fixtures/AR2605193-pedido.json' with { type: 'json' };
import remolqueConVentana from '../../remolques/corte/__fixtures__/AR2604412.json' with { type: 'json' };
import { emptyGanado } from '../../remolques/entradas-vacias.ts';
import { calcGanado } from '../../remolques/calc/ganado.ts';
import { MEDIDAS_CAL_GEMELO } from '../../remolques/ganado/medidas.ts';
import { generarCorteRemolques } from '../../remolques/corte/index.js';
import { pedidoDe } from '../../puertas/__fixtures__/ejemplos.ts';
import { araujo5365 } from '../../puertas/__fixtures__/araujo.ts';
import { pedidoBelts0478, pedidoLuz2927 } from '../../puertas/__fixtures__/beltsLuz.ts';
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
    // El cristal se corta: va en DISCO1, en azul de ventana. La capa de las plantillas antiguas ya no se dibuja (Iván, 12/2026).
    expect(coloresDe(puerta, p => p.capa === 'DISCO1').sort()).toEqual([AZUL_VENTANA, 7]);
    expect(coloresDe(puerta, p => p.capa === 'corte (vent)')).toEqual([]);
    const cortina = generarCorteLona(pedidoCortina, { ofStockSacos: '0230811' }).plano[0].dxf;
    expect(coloresDe(cortina, p => p.capa === 'ejes')).toEqual([AZUL_VENTANA]);
    expect(coloresDe(cortina, p => p.capa === 'DISCO1').sort()).toEqual([AZUL_VENTANA, 7]);
    const remolque = leerPlanoTexto(generarCorteRemolques(remolqueConVentana).archivo.plano.dxf).modelo;
    // Cuatro lados en el dibujo; en el corte la ventana sigue siendo una marca de rotulador, en rojo.
    expect(remolque.filter(p => p.capa === 'ROTULADOR' && p.color === AZUL_VENTANA)).toHaveLength(4);
  });
  // Estas puertas van en la plantilla de toldos, sin capa de cristal y con «curv» para el cutter: salían en negro y en menta.
  it.each([['Araujo', pedidoDe('AR2605365', araujo5365())], ['Belts Vigo', pedidoBelts0478()], ['Puertas Luz', pedidoLuz2927()]])('%s: hueco y cristal también en azul', (nombre, pedido) => {
    const plano = escribirPlanoPuertas({ pedido, cabecera: { cliente: 'PRUEBA', tecnico: 'IVÁN', revisor: '', fecha: '2026-12-23' } });
    // Las entradas de tubo de Belts y Luz son recortes de cutter, como en Portanova.
    expect(coloresDe(plano, p => p.capa === 'curv').sort()).toEqual(nombre === 'Araujo' ? [AZUL_VENTANA] : [MENTA, AZUL_VENTANA]);
    expect(coloresDe(plano, p => p.capa === 'corte (vent)')).toEqual([]);
    expect(coloresDe(plano, p => p.capa === 'DISCO1').sort()).toEqual([AZUL_VENTANA, 7]);
  });
  it.each(['REMOLCAR_ECONOMICO', 'REMOLCAR_ESTANDAR', 'CAL_MEDIDAS'])('ganado %s: la ventana del dibujo, en azul', (ganado) => {
    const input = { ...emptyGanado(ganado), material: 'LONA PVC 580 GRIS 7037 :250 AN (580)', arcosComprobados: true, goma: { codigo: 'SIN' }, ...(ganado === 'CAL_MEDIDAS' ? { medidasCal: MEDIDAS_CAL_GEMELO } : {}) };
    const elemento = { tipo: 'ganado', version: '10', input, result: calcGanado(input), paramsSnapshot: remolqueConVentana.params, of: '0225519' };
    const plano = leerPlanoTexto(generarCorteRemolques({ ...remolqueConVentana, elementos: [elemento] }).archivo.plano.dxf).modelo;
    expect(plano.filter(p => p.capa === 'ROTULADOR' && p.color === AZUL_VENTANA)).toHaveLength(4);
  });
  it('faldón con ventana: el cristal, también en azul en el dibujo', () => {
    expect(coloresDe(dxf, p => p.capa === 'corte').sort()).toEqual([AZUL_VENTANA, 7]);
  });
  it('la vista previa y el PDF llevan los mismos colores, y el PDF el grosor de cada capa', () => {
    const colores = html => new Set([...html.matchAll(/(?:stroke|fill)="(#[0-9a-f]+)"/g)].map(m => m[1]));
    const vista = colores(presentacionesDxf(puerta).map(h => svgPrimitivas(h.primitivas)).join(''));
    const papel = htmlPresentaciones(puerta);
    expect(colores(papel)).toEqual(vista);
    for (const c of [1, 3, 7, 106, MENTA, AZUL_VENTANA]) expect(vista, String(c)).toContain(COLOR_BLANCO[c]);
    expect(papel).toContain('stroke-width="0.3"');
    expect(papel).toContain('stroke-width="0.18"');
    expect(papel).toContain('style="stroke-width:0.13"');
  });
  it('la raya del cristal no sale con el grosor del contorno, ni en el CAD ni en el PDF: junto al hueco se haría un marco', () => {
    const cristales = puerta.replace(/\r\n/g, '\n').match(/\n {2}8\nDISCO1\n 62\n150\n[^\n]*\n[^\n]*\n/g);
    expect(cristales.length).toBeGreaterThan(0);
    expect(cristales.every(c => c.endsWith('370\n    18\n'))).toBe(true);
    expect(grosorCapa('DISCO1', false, AZUL_VENTANA)).toBe(.18);
    expect(grosorCapa('DISCO1', false, 7)).toBe(.3);
  });
  it('impresos en blanco y negro, ningún color se queda en un gris claro y la letra es casi negra', () => {
    const gris = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(COLOR_BLANCO[c].slice(i, i + 2), 16)); return .299 * r + .587 * g + .114 * b; };
    expect(gris(106)).toBeLessThan(80);
    for (const c of [1, 3, 5, 6, 23, MENTA, AZUL_VENTANA]) expect(gris(c), String(c)).toBeLessThan(120);
  });
});
