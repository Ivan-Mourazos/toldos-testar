import { describe, expect, it } from 'vitest';
import { pedidoDe, puerta4638 } from './__fixtures__/ejemplos.ts';
import { generarCortePuertas } from './corte.ts';
import { entidadesDePieza } from './corteEnPlano.ts';
import { corteDelPlano, entidadesCorte } from '../flujoDwg/corteDwg.js';
import { nuevaPuertaDeCliente } from './nuevaPuertaCliente.ts';
import { pedidosCompatibilidadClientes } from './__fixtures__/compatibilidadClientes.ts';
import { pedidosSantaPau } from './__fixtures__/santapau.ts';
import { corteHistorico } from './__fixtures__/corteHistorico.ts';
import { escribirPlanoPuertas } from './plano.ts';
import type { CortePuertas, EntidadesPuertas } from './tipos.ts';

// Iván, 29/12/2026: la raya del orillo vuelve en lo que puede salir de un resto (sacos, cristales y cachos), a medio
// centímetro de cada lado: así se selecciona y se borra sola en el programa de la máquina. La lona sigue sin ella.
const DE_CORTE = ['DISCO1', 'DISCO2', 'CUTTER'];
type Linea = EntidadesPuertas['lineas'][number];
const horizontales = (ls: Linea[]) => ls.filter(l => DE_CORTE.includes(l.capa) && Math.abs(l.y1 - l.y2) < .01);
const enOrillo = (c: CortePuertas) => horizontales(c.entidades.lineas)
  .filter(l => (Math.abs(l.y1) < .01 || Math.abs(l.y1 - c.anchoRollo) < .01) && Math.max(l.x1, l.x2) <= c.largo + .01);
/** Distancia de los extremos de una raya a la raya de corte más cercana. */
const separada = (l: Linea, todas: Linea[]) => Math.min(...todas.filter(o => o !== l && DE_CORTE.includes(o.capa))
  .flatMap(o => [[l.x1, l.y1], [l.x2, l.y2]].map(([x, y]) => {
    const [dx, dy] = [o.x2 - o.x1, o.y2 - o.y1], t = Math.max(0, Math.min(1, ((x - o.x1) * dx + (y - o.y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - o.x1 - t * dx, y - o.y1 - t * dy);
  })));

/** Dos rayas de corte por el mismo sitio: la cuchilla pasaría dos veces. */
const encima = (a: Linea, b: Linea) => {
  const L = Math.hypot(a.x2 - a.x1, a.y2 - a.y1); if (L < 1) return false;
  const [ux, uy] = [(a.x2 - a.x1) / L, (a.y2 - a.y1) / L], en = (x: number, y: number) => [(x - a.x1) * ux + (y - a.y1) * uy, Math.abs((y - a.y1) * ux - (x - a.x1) * uy)];
  const [p, q] = [en(b.x1, b.y1), en(b.x2, b.y2)];
  return p[1] < .1 && q[1] < .1 && Math.min(L, Math.max(p[0], q[0])) - Math.max(0, Math.min(p[0], q[0])) > 1;
};
describe('La raya del orillo, solo en lo que puede salir de un resto y suelta', () => {
  const pedido = () => { const p = puerta4638(); p.enrollable.sacoPartido = true; return pedidoDe('AR2604638', p); };
  it.each([['sin sacos de stock', {}], ['con sacos de stock', { ofStockSacos: '0230811' }]])('AR2604638 %s: la lona sin raya; sacos y cristal, con ella', (_, opciones) => {
    const { cortes } = generarCortePuertas(pedido(), opciones);
    const lonas = cortes.filter(c => c.colocadas.some(t => t.pieza.clase === 'pano'));
    const restos = cortes.filter(c => c.colocadas.every(t => t.pieza.clase === 'saco' || t.pieza.clase === 'cristal'));
    expect(lonas.length).toBeGreaterThan(0);
    for (const clase of ['saco', 'cristal']) expect(restos.some(c => c.colocadas.some(t => t.pieza.clase === clase)), clase).toBe(true);
    for (const c of lonas) expect(enOrillo(c), c.material).toEqual([]);
    for (const c of restos) {
      const rayas = enOrillo(c);
      expect(rayas.length, `${c.material} · ${c.opcion}`).toBeGreaterThan(0);
      for (const l of rayas) expect(separada(l, c.entidades.lineas)).toBeCloseTo(5, 3);
    }
  });
  it('la muestra del plano, que es la que se manda, lleva la misma raya suelta y una sola vez', () => {
    for (const c of generarCortePuertas(pedido()).cortes) for (const t of c.colocadas) {
      if (t.pieza.clase !== 'saco' && t.pieza.clase !== 'cristal') continue;
      const { lineas } = entidadesDePieza(c, t, { cerrarOrillo: true });
      const claves = lineas.map(l => JSON.stringify([l.capa, l.x1, l.y1, l.x2, l.y2].map(v => (typeof v === 'number' ? Math.round(v * 100) : v))));
      expect(new Set(claves).size).toBe(claves.length);
      const sueltas = lineas.filter(l => DE_CORTE.includes(l.capa) && Math.abs(separada(l, lineas) - .5) < .001);
      // La de abajo, siempre: en el plano la muestra va sola, apoyada en el borde de su resto.
      const tocaArriba = !t.girada && Math.abs(t.y + t.pieza.alto * 10 - c.anchoRollo) < .01;
      expect(sueltas).toHaveLength(1 + Number(tocaArriba));
    }
  });
  // Iván, 29/12/2026, en ZWCAD: «la raya de debajo a 0.5 en los sacos enteros; en lo de empatar, no». Solo la llevaba la
  // muestra que en la fila del rollo tocaba el orillo, y en una pareja le faltaba medio centímetro a la raya común.
  it('AR2605035: en el plano, cada saco, entero o en dos, lleva suelta la raya de abajo y entera la común', () => {
    const pedido = pedidosCompatibilidadClientes().find(p => p.orderCode === 'AR2605035')!;
    const dxf = escribirPlanoPuertas({ pedido, cabecera: { cliente: 'PORTANOVA', tecnico: 'IVÁN', revisor: '', fecha: '2026-12-29' } });
    const lineas = (entidadesCorte(corteDelPlano(dxf).entidades) as EntidadesPuertas).lineas.filter(l => DE_CORTE.includes(l.capa));
    const caja = (ls: Linea[]) => { const xs = ls.flatMap(l => [l.x1, l.x2]), ys = ls.flatMap(l => [l.y1, l.y2]);
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; };
    // Las rayas que se tocan, o casi, son de la misma muestra.
    const muestras: Linea[][] = [];
    for (const l of lineas) {
      const b = caja([l]), suyas = muestras.filter(m => m.some(o => { const a = caja([o]); return a.x0 <= b.x1 + 9 && b.x0 <= a.x1 + 9 && a.y0 <= b.y1 + 9 && b.y0 <= a.y1 + 9; }));
      for (const m of suyas) muestras.splice(muestras.indexOf(m), 1);
      muestras.push([...suyas.flat(), l]);
    }
    const sacos = muestras.map(ls => ({ ls, b: caja(ls) })).filter(({ b }) => b.x1 - b.x0 > 2000 && b.y1 - b.y0 < 700);
    expect(sacos.filter(({ b }) => b.y1 - b.y0 < 330)).toHaveLength(4);
    expect(sacos.filter(({ b }) => b.y1 - b.y0 > 600)).toHaveLength(4);
    for (const { ls, b } of sacos) {
      const abajo = horizontales(ls).filter(l => Math.abs(l.y1 - b.y0) < 1);
      expect(abajo).toHaveLength(1);
      expect(separada(abajo[0], ls)).toBeCloseTo(5, 1);
      const comun = horizontales(ls).filter(l => Math.abs(l.y1 - (b.y0 + b.y1) / 2) < 1 && Math.abs(l.x2 - l.x1) > 1000);
      expect(comun).toHaveLength(b.y1 - b.y0 > 600 ? 1 : 0);
      for (const l of comun) for (const x of [l.x1, l.x2]) expect(Math.min(...ls.filter(o => o !== l).flatMap(o => [[o.x1, o.y1], [o.x2, o.y2]]).map(([a, c]) => Math.hypot(a - x, c - l.y1)))).toBeLessThan(.5);
    }
  });
  it('sacos girados en un corte solo de sacos: en la muestra ningún lado lleva dos rayas', () => {
    let giradas = 0;
    for (const pedido of [...pedidosSantaPau(), ...pedidosCompatibilidadClientes()]) for (const c of [generarCortePuertas(pedido), corteHistorico(generarCortePuertas(pedido))].flatMap(r => r.cortes)) for (const t of c.colocadas) {
      if (t.pieza.clase !== 'saco') continue;
      if (t.girada) giradas++;
      const lineas = entidadesDePieza(c, t, { cerrarOrillo: true }).lineas.map(l => ({ ...l, x1: l.x1 * 10, y1: l.y1 * 10, x2: l.x2 * 10, y2: l.y2 * 10 })).filter(l => DE_CORTE.includes(l.capa));
      expect(lineas.flatMap((a, i) => lineas.slice(i + 1).filter(b => encima(a, b)).map(b => [a, b])), pedido.orderCode).toEqual([]);
    }
    expect(giradas).toBeGreaterThan(0);
  });
  it('saco confeccionado: el lado común se corta una vez y el del orillo va suelto, también por la vía del DWG', () => {
    const p = { ...nuevaPuertaDeCliente('portanova', 'saco-confeccionado'), frente: 2000, alto: 9, of: '0234043', confirmada: true };
    const pedidoSaco = pedidoDe('AR2605585', p), [c] = generarCortePuertas(pedidoSaco).cortes;
    const largas = (ls: Linea[]) => horizontales(ls).map(l => Math.round(Math.abs(l.x2 - l.x1))).sort((a, b) => a - b);
    // Las dos mitades (la del orillo, 1 cm más corta) y la pieza sin empate, que va encima y no toca el orillo.
    expect(largas(c.entidades.lineas)).toEqual([10065, 10075, 10075, 20130, 20130]);
    const dxf = escribirPlanoPuertas({ pedido: pedidoSaco, cabecera: { cliente: 'PORTANOVA', tecnico: 'IVÁN', revisor: '', fecha: '2026-12-29' } });
    const bot = entidadesCorte(corteDelPlano(dxf).entidades) as EntidadesPuertas;
    expect(largas(bot.lineas)).toEqual([10065, 10075, 10075, 20130, 20130]);
  });
});
