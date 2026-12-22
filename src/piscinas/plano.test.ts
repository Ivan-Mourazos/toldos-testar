import { describe, expect, it } from 'vitest';
import { corteDelPlano, entidadesModelo } from '../flujoDwg/corteDwg.js';
import * as casos from './casos.ts';
import { generarCortePiscinas } from './corte.ts';
import { dibujarCortePiscina, escribirPlanoPiscinas, repartirHojaPiscina, type Zona } from './plano.ts';
import type { FichaPiscina, PedidoPiscinas } from './tipos.ts';

const cabecera = { cliente: 'CLIENTE DE PRUEBA', tecnico: 'JAIME', revisor: 'IVÁN', fecha: '2026-12-22' };
const pedido = (...fichas: FichaPiscina[]): PedidoPiscinas => ({ schemaVersion: 1, kind: 'piscinas', orderCode: 'AR.26.05269',
  elementos: fichas.map((f, i) => ({ id: `l${i + 1}`, input: { ...f, of: `023000${i}` } })) });
const conRejilla = (f: FichaPiscina, largo: number, distancia: number): FichaPiscina =>
  ({ ...f, rejilla: { ancho: 30, largo, lado: 0, distancia, material: 'PANPISCINA' } });
const hojas = (dxf: string) => [...dxf.replace(/\r/g, '').matchAll(/AcDbLayout\n {2}1\n([^\n]*)/g)].map(m => m[1]).filter(n => /LONA/.test(n));

describe('hoja del plano de piscina', () => {
  it.each([
    ['rectángulo', { x0: 0, y0: 0, x1: 10, y1: 6 }, { x0: 0, y0: 0, x1: 9, y1: 5 }, { x0: 0, y0: 0, x1: 20, y1: 4 }],
    ['corte larguísimo', { x0: 0, y0: 0, x1: 10, y1: 9 }, { x0: 0, y0: 0, x1: 6, y1: 13 }, { x0: 0, y0: 0, x1: 45, y1: 9 }],
    ['sin empates ni corte', { x0: 0, y0: 0, x1: 10, y1: 6 }, null, null],
  ] as [string, Zona, Zona | null, Zona | null][])('las vistas no se pisan ni tapan el cajetín: %s', (_n, d, e, c) => {
    const r = repartirHojaPiscina(d, e, c), sitios = [r.dibujo, r.empates, r.corte].filter(z => z !== null);
    const cajetin = { x0: 189.1, y0: 8, x1: 289.1, y1: 35 };
    for (const z of sitios) {
      expect(z.x0).toBeGreaterThanOrEqual(10); expect(z.x1).toBeLessThanOrEqual(287.1 + 1e-9);
      expect(z.y0).toBeGreaterThanOrEqual(11); expect(z.y1).toBeLessThanOrEqual(199.9);
      for (const o of [cajetin, ...sitios.filter(s => s !== z)]) {
        expect(z.x1 <= o.x0 || z.x0 >= o.x1 || z.y1 <= o.y0 || z.y0 >= o.y1).toBe(true);
      }
    }
  });

  it.each([
    ['5269', conRejilla(casos.AR2605269, 767, 218)], ['5434, con dos opciones', casos.AR2605434],
    ['5710', conRejilla(casos.AR2605710, 400, 150)], ['5207', casos.AR2605207],
  ])('del recuadro CORTE sale el mismo corte que calcula la web: %s', (_n, ficha) => {
    const p = pedido(ficha), calculado = generarCortePiscinas(p);
    const plano = corteDelPlano(escribirPlanoPiscinas({ pedido: p, cabecera, calculado }));
    expect(plano.error).toBeNull();
    const total = (k: 'lineas' | 'circulos' | 'arcos') => calculado.cortes.reduce((s, c) => s + c.entidades[k].length, 0);
    const enPlano = plano.entidades as { capa: string; segmentos?: unknown[]; circulos?: unknown[]; arcos?: unknown[] }[];
    const maquina = enPlano.filter(e => ['DISCO1', 'CUTTER', 'ROTULADOR'].includes(e.capa));
    expect(maquina.reduce((s, e) => s + (e.segmentos?.length ?? 0), 0)).toBe(total('lineas'));
    expect(maquina.reduce((s, e) => s + (e.circulos?.length ?? 0), 0)).toBe(total('circulos'));
    expect(maquina.reduce((s, e) => s + (e.arcos?.length ?? 0), 0)).toBe(total('arcos'));
  });

  it('el paño que no deja leer su nombre lo lleva fuera, sin que llegue a la máquina', () => {
    const { cortes: [c] } = generarCortePiscinas(pedido(casos.AR2605710)), { lienzo } = dibujarCortePiscina(c);
    const fuera = lienzo.textos.filter(t => t.capa === 'referencia-1');
    expect(fuera.map(t => t.valor)).toEqual(['A6']);
    expect(fuera[0].y + fuera[0].h / 2).toBeLessThan(0);
  });

  it('en un corte largo las cotas crecen con el rollo para que se lean en papel', () => {
    const { cortes } = generarCortePiscinas(pedido(casos.AR2605434));
    for (const c of cortes) for (const cota of dibujarCortePiscina(c).lienzo.cotas) expect(cota.alturaTexto! * 100).toBeGreaterThanOrEqual(c.largo / 10 / 80);
    const [corto] = generarCortePiscinas(pedido(casos.AR2605269)).cortes;
    expect(dibujarCortePiscina(corto).lienzo.cotas.every(cota => cota.alturaTexto! >= .2)).toBe(true);
  });

  it('una hoja por lona, con su OF y sus metros en el cajetín', () => {
    const dxf = escribirPlanoPiscinas({ pedido: pedido(casos.AR2605269, casos.AR2605710), cabecera });
    expect(new Set(hojas(dxf))).toEqual(new Set(['LONA A', 'LONA B']));
    for (const valor of ['0230000', '0230001', '17,52 ML', '1/2', '2/2', 'EMPATES']) expect(dxf).toContain(valor);
    expect(entidadesModelo(dxf).length).toBeGreaterThan(100);
  });
});
