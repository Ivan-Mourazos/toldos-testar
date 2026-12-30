import { escribirDxf2004 } from '../domain/corteLona/dxfCorte.js';
import { anchoArial } from '../domain/corteLona/texto.js';
import { buscarColocacion, PRESUPUESTO_TETRIS, type PiezaCorte } from '../domain/corteLona/colocacionTetris.ts';
import type { EntidadesPuertas } from '../puertas/tipos.ts';
import { piezasBolsa } from './piezas.ts';
import { nombreReferencia } from './referencia.ts';
import type { Bolsa, Patron, PiezaBolsa, Referencia } from './tipos.ts';

const HUECO = 60;
/** Entre piezas del mismo rollo. */
const SEPARACION = 20;
/** La cordura es de 1600, pero la de Ø45 reforzada, de 1605, va igual a lo ancho: se come ese medio centímetro (Iván, 30/12/2026). */
const ROLLO = { pvc: 3000, cordura: 1606 };
const ALTO_TITULO = 80;
const ALTO_ROTULO = 50;
const RENGLON = 1.6;

const cm = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1, useGrouping: false });

/** Las BR2 y BR4 se cortan igual en los dos patrones: su nombre no lo lleva. */
export const nombreFichero = (r: Referencia, patron: Patron) =>
  'largo' in r ? nombreReferencia(r) : `${nombreReferencia(r)} ${patron === 'reforzado' ? 'REFORZADA' : 'NORMAL'}`;

function rotulosHerrajes({ herrajes: h }: Bolsa, r: Referencia): string[] {
  const cinta = 'largo' in r ? '' : ' NEGRAS DE SOLDAR';
  return [
    `BASE MADERA ${h.tablero} CM`,
    ...(h.aro ? [`ARO ${h.aro} CM`] : []),
    ...(h.bolsillo ? [`BOLSILLO TRANSPARENTE DE ${h.bolsillo} CM, ABIERTO POR UN LADO`] : []),
    ...(h.anillas ? [`${h.anillas} ANILLAS`] : []),
    ...h.cintas.map(c => {
      const que = `${c.cantidad} ${c.cantidad === 1 ? 'CINTA' : 'CINTAS'}${cinta}`;
      if (c.medida === null) return `${que}: MEDIDA SIN CONFIRMAR`;
      return `${que} DE ${cm(c.medida)} CM${c.tramos ? ` (${c.tramos.map(cm).join(' + ')})` : ''}`;
    }),
  ];
}

const NOMBRES: Record<PiezaBolsa['clave'], string> = {
  cuerpo: 'CUERPO', funda: 'FUNDA', banda: 'COSTADOS Y FONDO', frente: 'FRENTE', fondo: 'FONDO', 'fondo-interior': 'FONDO INTERIOR', cordura: 'CORDURA',
};

export function trasladar(e: EntidadesPuertas, dx: number, dy: number): EntidadesPuertas {
  const punto = <T extends { x: number; y: number }>(p: T): T => ({ ...p, x: p.x + dx, y: p.y + dy });
  return {
    lineas: e.lineas.map(l => ({ ...l, x1: l.x1 + dx, y1: l.y1 + dy, x2: l.x2 + dx, y2: l.y2 + dy })),
    textos: e.textos.map(punto), arcos: e.arcos.map(punto), circulos: e.circulos.map(punto),
  };
}

/** Un cuarto de vuelta a la izquierda; `h` es el alto de la pieza sin girar. */
export function girar(e: EntidadesPuertas, h: number): EntidadesPuertas {
  const punto = <T extends { x: number; y: number }>(p: T): T => ({ ...p, x: h - p.y, y: p.x });
  return {
    lineas: e.lineas.map(l => ({ ...l, x1: h - l.y1, y1: l.x1, x2: h - l.y2, y2: l.x2 })),
    textos: e.textos.map(t => ({ ...punto(t), giro: (t.giro ?? 0) + 90 })),
    arcos: e.arcos.map(a => {
      const desde = (a.desde + 90) % 360;
      return { ...punto(a), desde, hasta: desde + a.hasta - a.desde };
    }),
    circulos: e.circulos.map(punto),
  };
}

export interface PiezaColocada { pieza: PiezaBolsa; x: number; y: number; /** Medidas tal como queda puesta. */ w: number; h: number; girada: boolean }

/** Coloca las piezas de una tela gastando el menor largo de rollo (x), con el mismo colocador que los demás productos. */
function colocar(piezas: PiezaBolsa[], rollo: number): PiezaColocada[] {
  let x = 0;
  const enFila = piezas.map((p, i) => {
    const r = { id: String(i), x, y: 0, w: p.w + SEPARACION, h: p.h + SEPARACION, girada: false };
    x += r.w;
    return r;
  });
  const formas: PiezaCorte[] = enFila.map(({ id, w, h }) => ({ id, formas: w === h ? [{ w, h, girada: false }] : [{ w, h, girada: false }, { w: h, h: w, girada: true }] }));
  const puestas = buscarColocacion(formas, rollo + SEPARACION, enFila, { restantes: PRESUPUESTO_TETRIS });
  return piezas.map((pieza, i) => {
    const r = puestas.find(q => q.id === String(i))!;
    return { pieza, x: r.x, y: r.y, w: r.w - SEPARACION, h: r.h - SEPARACION, girada: r.girada };
  });
}

/** El nombre de la pieza, donde no pisa ninguna raya. */
function rotuloPieza(p: PiezaBolsa): EntidadesPuertas['textos'] {
  if (p.tela !== 'pvc') return [];
  // El cuerpo redondo lleva rayas por el medio: su nombre va en los 10 cm del bajo, que están libres.
  const enBajo = p.forma === 'rectangulo' && p.clave === 'cuerpo';
  // En las BR4 la raya y su flecha van por el centro: el nombre, a un lado y abajo.
  const alLado = p.clave === 'frente' ? .25 : .5, abajo = p.clave === 'banda' || p.clave === 'frente' ? .25 : .5;
  const valor = NOMBRES[p.clave], hueco = p.w * (p.clave === 'frente' ? .35 : .7);
  return [{ capa: 'texto', x: p.w * alLado, y: enBajo ? 50 : p.h * abajo, h: Math.min(ALTO_ROTULO, hueco / anchoArial(valor, 1)), valor, centrado: true }];
}

export interface CorteIndividual {
  nombre: string;
  dxf: string;
  entidades: EntidadesPuertas;
  colocadas: PiezaColocada[];
  avisos: string[];
}

/** El fichero de una sola bolsa para la máquina: el PVC abajo, la cordura encima y arriba lo que se prepara aparte.
 * Aquí manda el rollo: las piezas se giran para gastar menos. El planteamiento se dibuja aparte, con la bolsa de pie.
 * Los rótulos van en la capa «texto», que la máquina no dibuja. */
export function corteIndividual(r: Referencia, patron: Patron): CorteIndividual {
  const bolsa = piezasBolsa(r, patron), nombre = nombreFichero(r, patron);
  const tela = (t: PiezaBolsa['tela']) => colocar(bolsa.piezas.filter(p => p.tela === t), ROLLO[t]);
  const colocadas = tela('pvc');
  let alto = Math.max(...colocadas.map(c => c.y + c.h));
  const entidades: EntidadesPuertas = { lineas: [], textos: [], arcos: [], circulos: [] };
  const titulo = (valor: string, h: number) => {
    alto += h * RENGLON - h;
    entidades.textos.push({ capa: 'texto', x: 0, y: alto, h, valor });
    alto += h;
  };
  titulo('PVC 900 GR', ALTO_TITULO);
  alto += 2 * HUECO;
  const cordura = tela('cordura').map(c => ({ ...c, y: c.y + alto }));
  colocadas.push(...cordura);
  alto = Math.max(...cordura.map(c => c.y + c.h));
  titulo('CORDURA', ALTO_TITULO);
  alto += 2 * HUECO;
  for (const t of rotulosHerrajes(bolsa, r).reverse()) titulo(t, ALTO_TITULO);
  alto += HUECO;
  titulo(nombre, ALTO_TITULO * 1.5);

  for (const { pieza, x, y, girada } of colocadas) {
    const suelta = { ...pieza.entidades, textos: rotuloPieza(pieza) };
    const e = trasladar(girada ? girar(suelta, pieza.h) : suelta, x, y);
    entidades.lineas.push(...e.lineas); entidades.arcos.push(...e.arcos); entidades.circulos.push(...e.circulos); entidades.textos.push(...e.textos);
  }
  return { nombre, entidades, colocadas, avisos: bolsa.avisos, dxf: escribirDxf2004(entidades) };
}
