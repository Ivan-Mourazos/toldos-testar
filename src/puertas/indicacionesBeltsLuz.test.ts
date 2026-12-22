import { describe, expect, it } from 'vitest';
import { corteDelPlano } from '../flujoDwg/corteDwg.js';
import { presentacionesDxf } from '../flujoDwg/planoDxf.js';
import { auditarDxf } from '../domain/corteLona/auditoriaPlano.js';
import { alzadoBelts, alzadoPuertasLuz, CLASE_INDICACION } from './alzadoBeltsLuz.ts';
import { calcularPuerta } from './calcular.ts';
import { leerPedidoPuertas } from './pedido.ts';
import { escribirPlanoPuertas } from './plano.ts';
import type { FormaAlzado } from './alzado.ts';
import type { PedidoPuertas } from './tipos.ts';
import * as fixtures from './__fixtures__/beltsLuz.ts';

const cabecera = { cliente: 'X', tecnico: 'I', revisor: '', fecha: '22/12/2026' };
const casos: Array<[string, () => PedidoPuertas]> = [
  ['Luz 2927', fixtures.pedidoLuz2927], ['Luz 4660', fixtures.pedidoLuz4660], ['Luz 0374', fixtures.pedidoLuz0374],
  ['Luz 0326', fixtures.pedidoLuz0326], ['Luz 3463', fixtures.pedidoLuz3463], ['Belts 4762', fixtures.pedidoBelts4762],
  ['Belts 2598', fixtures.pedidoBelts2598], ['Belts 5965', fixtures.pedidoBelts5965], ['Belts 3480', fixtures.pedidoBelts3480],
  ['Belts 0478', fixtures.pedidoBelts0478],
];
type Zona = { x0: number; y0: number; x1: number; y1: number };
type Primitiva = { tipo: string; valor?: string; recorte?: { id: string; zona: Zona } };
const puntas = (formas: FormaAlzado[]) => formas.flatMap(f => (f.tipo === 'poligono' && f.clase === CLASE_INDICACION ? [f.puntos.at(-1)!] : []));

describe.each(casos)('plano de %s', (_nombre, pedido) => {
  const leido = leerPedidoPuertas(pedido());
  const dxf = escribirPlanoPuertas({ pedido: leido, cabecera });

  // Las ventanas del papel no se pisan (solo pueden compartir unos cm de margen en blanco): lo que se corta de restos se ve una sola vez y entero (AR2602927, AR2604762).
  it('enseña cada pieza en una sola ventana', () => {
    for (const hoja of presentacionesDxf(dxf)) {
      const ps = hoja.primitivas as Primitiva[];
      const zonas = [...new Map(ps.flatMap(p => (p.recorte ? [[p.recorte.id, p.recorte.zona] as const] : []))).values()];
      zonas.forEach((a, i) => zonas.slice(i + 1).forEach(b =>
        expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.2).toBe(false)));
    }
  });

  it('las flechas no pisan textos y no llegan al corte', () => {
    const [hoja] = auditarDxf(dxf).hojas;
    expect(hoja.solapes).toEqual([]);
    expect(hoja.recortes).toEqual([]);
    expect(corteDelPlano(dxf).error).toBeNull();
  });
});

describe('flechas de las notas', () => {
  it('Luz con tubo en el faldón: soldar el saco y cerrar la E.T. en su raya, la pestaña en su borde y el saco de arena en las suyas', () => {
    const p = fixtures.pedidoLuz2927().elementos[0].input, g = alzadoPuertasLuz(p, calcularPuerta(p));
    const rayas = g.formas.flatMap(f => (f.tipo === 'linea' && f.clase === 'puerta-marca' ? [f] : []));
    const ps = puntas(g.formas);
    expect(ps).toHaveLength(5);
    expect(ps.filter(([x, y]) => Math.abs(y - 440) < 0.01 && x > 0 && x < p.frente)).toHaveLength(2);
    expect(ps.some(([x, y]) => x === -1.5 && Math.abs(y - 469) < 0.01)).toBe(true);
    for (const [x, y] of ps.filter(([x]) => x >= 0)) expect(rayas.some(r => (Math.abs(r.y1 - y) < 0.01 && r.y1 === r.y2 && x > r.x1 && x < r.x2)
      || (Math.abs(r.x1 - x) < 0.01 && r.x1 === r.x2 && y > r.y1 && y < r.y2))).toBe(true);
  });

  it('Luz sin tubo en el faldón: no hay E.T. que cerrar abajo, así que esa nota no señala nada', () => {
    const p0 = fixtures.pedidoLuz2927().elementos[0].input, p = { ...p0, puertasluz: { ...p0.puertasluz!, bajoEt: 0 } };
    expect(puntas(alzadoPuertasLuz(p, calcularPuerta(p)).formas)).toHaveLength(4);
  });

  it('Belts: la pestaña de 3 cm en su borde y la E.T. del bajo en la raya donde se cierra', () => {
    const p = fixtures.pedidoBelts4762().elementos[0].input, g = alzadoBelts(p, calcularPuerta(p));
    const [pestana, cerrar] = puntas(g.formas);
    expect(pestana).toEqual([-1.5, p.alto]);
    expect(cerrar[1]).toBeCloseTo(p.alto - p.belts!.bajoEt);
  });

  it('AR2505965: la nota de los huecos no cae dentro del cristal del ventanal', () => {
    const p = fixtures.pedidoBelts5965().elementos[0].input, g = alzadoBelts(p, calcularPuerta(p));
    const cristales = g.formas.flatMap(f => (f.tipo === 'rect' && f.clase === 'puerta-cristal' ? [f] : []));
    const notas = g.formas.flatMap(f => (f.tipo === 'texto' && f.lineas[0] === '6 CM (HUECOS)' ? [f] : []));
    expect(notas).toHaveLength(3);
    for (const n of notas) expect(cristales.some(c => n.y > c.y && n.y - n.tamano! < c.y + c.alto)).toBe(false);
  });

  // En la puerta de 207 la nota se movía al arreglar los solapes y quedaba lejos, con una guía de lado a lado del plano.
  it('AR2604660: «PISAR 3CM» se queda junto al saco de arena', () => {
    const p = fixtures.pedidoLuz4660();
    const g = alzadoPuertasLuz(p.elementos[0].input, calcularPuerta(p.elementos[0].input));
    const nota = g.formas.find(f => f.tipo === 'texto' && f.lineas[0] === 'PISAR 3CM')!;
    const hoja = presentacionesDxf(escribirPlanoPuertas({ pedido: leerPedidoPuertas(p), cabecera }))[0];
    const enPlano = (hoja.primitivas as Array<{ tipo: string; valor?: string; punto?: [number, number] }>).filter(q => q.tipo === 'texto' && q.valor);
    const de = (v: string) => enPlano.find(q => q.valor!.replace(/\s+/g, ' ') === v)!.punto!;
    const saco = g.formas.find(f => f.tipo === 'texto' && f.lineas[0].startsWith('SOLDAR 5CM'))!;
    if (nota.tipo !== 'texto' || saco.tipo !== 'texto') throw Error('faltan las notas');
    const escala = Math.abs(de('PISAR 3CM')[1] - de(saco.lineas[0])[1]) / Math.abs(nota.y - saco.y);
    expect(escala).toBeLessThan(0.5);
  });
});
