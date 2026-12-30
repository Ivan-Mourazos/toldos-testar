import { escribirDxf2004 } from '../domain/corteLona/dxfCorte.js';
import { estirarAlBorde } from '../domain/corteLona/estirarAlBorde.js';
import { anchoArial } from '../domain/corteLona/texto.js';
import { unirRectas } from '../domain/corteLona/unirRectas.js';
import type { EntidadesPuertas } from '../puertas/tipos.ts';
import { girar, trasladar } from './individual.ts';
import { piezasBolsa } from './piezas.ts';
import { nombreReferencia } from './referencia.ts';
import { colocarEnRollo, type PiezaPuesta } from './rollo.ts';
import type { Patron, PiezaBolsa, Referencia } from './tipos.ts';

export interface LineaBolsas { referencia: Referencia; patron: Patron; cantidad: number; color: string }
export interface RolloBolsas {
  tela: PiezaBolsa['tela'];
  titulo: string;
  /** Ancho del rollo y largo que se gasta, en mm. */
  ancho: number;
  largo: number;
  puestas: PiezaPuesta[];
  /** De qué línea del pedido es cada una, en el mismo orden. */
  deLinea: number[];
  /** Con el origen en la esquina del rollo. */
  entidades: EntidadesPuertas;
}
export interface CortePedido { rollos: RolloBolsas[]; entidades: EntidadesPuertas; dxf: string; avisos: string[] }

const ANCHO = { pvc: 3000, cordura: 1600 };
/** La cordura de Ø45 reforzada mide 1605 y va igual a lo ancho: se come ese medio centímetro (Iván, 30/12/2026). */
const ADMITE = { pvc: 3000, cordura: 1606 };
const ENTRE_ROLLOS = 600;
const ALTO_TITULO = 120;
const ALTO_ROTULO = 40;
const EPS = .01;
const NOMBRES: Record<PiezaBolsa['clave'], string> = {
  cuerpo: 'CUERPO', funda: 'FUNDA', banda: 'COSTADOS Y FONDO', frente: 'FRENTE', fondo: 'FONDO', 'fondo-interior': 'FONDO INTERIOR', cordura: 'CORDURA',
};

/** El cuarto de vuelta de `girar`, las veces que haga falta. */
export function girada(e: EntidadesPuertas, p: PiezaPuesta): EntidadesPuertas {
  let r = e;
  for (let i = 0; i < p.giro / 90; i++) r = girar(r, i % 2 ? p.pieza.w : p.pieza.h);
  return r;
}

/** De qué bolsa es cada pieza: en el rollo van mezcladas las de varias. Los textos no los dibuja la máquina. */
function rotulo(p: PiezaPuesta, bolsa: string): EntidadesPuertas['textos'] {
  const { pieza } = p, x = p.x + p.w / 2, y = p.y + p.h / 2;
  const valores = [NOMBRES[pieza.clave], bolsa];
  if (pieza.forma === 'disco') {
    const h = Math.min(ALTO_ROTULO, ...valores.map(v => pieza.w * .75 / anchoArial(v, 1)));
    return valores.map((valor, i) => ({ capa: 'texto', x, y: y + (i ? -.8 : .8) * h, h, valor, centrado: true }));
  }
  const valor = valores.join(' ');
  const poner = (u: number, v: number, hueco: number): EntidadesPuertas['textos'] => {
    const suelto: EntidadesPuertas = { lineas: [], arcos: [], circulos: [], textos: [{ capa: 'texto', x: u, y: v, h: Math.min(ALTO_ROTULO, hueco / anchoArial(valor, 1)), valor, centrado: true }] };
    return trasladar(girada(suelto, p), p.x, p.y).textos;
  };
  if (pieza.forma === 'curva') {
    // En el centro de la banda: la caja de la pieza queda en parte fuera de ella.
    const [a, b] = pieza.entidades.arcos;
    return poner(a.x, a.y + (a.r + b.r) / 2, pieza.w * .35);
  }
  // El cuerpo redondo solo tiene libres los 10 cm del bajo.
  if (pieza.clave === 'cuerpo' && pieza.forma === 'rectangulo') return poner(pieza.w / 2, 50, pieza.w * .7);
  if (pieza.clave === 'frente') return poner(pieza.w / 4, pieza.h / 4, pieza.w * .35);
  if (pieza.clave === 'banda') return poner(pieza.w / 2, pieza.h / 4, pieza.w * .35);
  return poner(pieza.w / 2, pieza.h / 2, pieza.w * (pieza.forma === 'cruz' ? .4 : .7));
}

/** Las rayas de corte de un rollo: las comunes, una vez, y ninguna en el orillo. */
function limpiar(e: EntidadesPuertas, ancho: number): EntidadesPuertas {
  const recta = (l: EntidadesPuertas['lineas'][number]) => l.capa === 'DISCO1' && (Math.abs(l.x1 - l.x2) < EPS || Math.abs(l.y1 - l.y2) < EPS);
  const estirada = { ...e, lineas: e.lineas.map(l => ({ ...l })) };
  estirarAlBorde(estirada, ancho);
  const enOrillo = (l: EntidadesPuertas['lineas'][number]) => Math.abs(l.y1 - l.y2) < EPS && (Math.abs(l.y1) < EPS || Math.abs(l.y1 - ancho) < EPS);
  const tramos = estirada.lineas.filter(l => recta(l) && !enOrillo(l)).map((l): ['x' | 'y', number, number, number] =>
    Math.abs(l.x1 - l.x2) < EPS ? ['x', l.x1, l.y1, l.y2] : ['y', l.y1, l.x1, l.x2]);
  const unidas = unirRectas(tramos).map(([eje, c, a, b]) => eje === 'x'
    ? { capa: 'DISCO1', x1: c, y1: a, x2: c, y2: b } : { capa: 'DISCO1', x1: a, y1: c, x2: b, y2: c });
  return { ...estirada, lineas: [...unidas, ...estirada.lineas.filter(l => !recta(l))] };
}

/** El corte de un pedido entero: un rollo de PVC por color y uno de cordura, uno encima de otro. */
export function cortePedido(lineas: LineaBolsas[]): CortePedido {
  const avisos = new Set<string>(), deBolsa = new Map<PiezaBolsa, string>(), deLinea = new Map<PiezaBolsa, number>();
  const porRollo = new Map<string, PiezaBolsa[]>();
  for (const [n, { referencia, patron, cantidad, color }] of lineas.entries()) {
    if (!Number.isInteger(cantidad) || cantidad < 1) throw new Error(`La cantidad de ${nombreReferencia(referencia)} no es válida: ${cantidad}`);
    for (let i = 0; i < cantidad; i++) {
      const bolsa = piezasBolsa(referencia, patron);
      bolsa.avisos.forEach(a => avisos.add(a));
      for (const p of bolsa.piezas) {
        deBolsa.set(p, nombreReferencia(referencia)); deLinea.set(p, n);
        const clave = p.tela === 'pvc' ? `PVC 900 GR ${color.trim().toUpperCase()}` : 'CORDURA';
        porRollo.set(clave, [...porRollo.get(clave) ?? [], p]);
      }
    }
  }
  const nombres = [...porRollo.keys()].sort((a, b) => Number(a === 'CORDURA') - Number(b === 'CORDURA'));
  const rollos = nombres.map((titulo): RolloBolsas => {
    const piezas = porRollo.get(titulo)!, tela = piezas[0].tela;
    const { puestas, largo } = colocarEnRollo(piezas, ADMITE[tela]);
    const e: EntidadesPuertas = { lineas: [], textos: [], arcos: [], circulos: [] };
    for (const p of puestas) {
      const suya = trasladar(girada({ ...p.pieza.entidades, textos: [] }, p), p.x, p.y);
      e.lineas.push(...suya.lineas); e.arcos.push(...suya.arcos); e.circulos.push(...suya.circulos);
      e.textos.push(...rotulo(p, deBolsa.get(p.pieza)!));
    }
    return { tela, titulo, ancho: ANCHO[tela], largo, puestas, deLinea: puestas.map(p => deLinea.get(p.pieza)!), entidades: limpiar(e, ANCHO[tela]) };
  });
  // El primero, arriba, como lo deja la oficina.
  const entidades: EntidadesPuertas = { lineas: [], textos: [], arcos: [], circulos: [] };
  let y = 0;
  for (const r of [...rollos].reverse()) {
    const e = trasladar(r.entidades, 0, y);
    entidades.lineas.push(...e.lineas); entidades.arcos.push(...e.arcos); entidades.circulos.push(...e.circulos); entidades.textos.push(...e.textos);
    entidades.textos.push({ capa: 'texto', x: 0, y: y + r.ancho + ALTO_TITULO, h: ALTO_TITULO, valor: r.titulo });
    y += r.ancho + 2 * ALTO_TITULO + ENTRE_ROLLOS;
  }
  return { rollos, entidades, avisos: [...avisos], dxf: escribirDxf2004(entidades) };
}
