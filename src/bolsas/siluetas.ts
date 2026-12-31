import type { PiezaBolsa } from './tipos.ts';

type Punto = [number, number];
/** Trozo convexo de una pieza, con los puntos en sentido antihorario. */
interface Trozo { puntos: Punto[]; recto: boolean }
export type Giro = 0 | 90 | 180 | 270;
/** Una pieza girada, partida en trozos convexos. `w` y `h` son su caja. */
export interface Silueta { id: number; w: number; h: number; giro: Giro; trozos: Trozo[] }
type Tramo = [number, number];

const LADOS_DISCO = 48;
const TRAMOS_CURVA = 12;
const EPS = .01;

/** Envolvente convexa, en sentido antihorario. */
function envolvente(puntos: Punto[]): Punto[] {
  const p = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const media = (ps: Punto[]) => {
    const r: Punto[] = [];
    for (const q of ps) {
      while (r.length > 1 && (r.at(-1)![0] - r.at(-2)![0]) * (q[1] - r.at(-2)![1]) - (r.at(-1)![1] - r.at(-2)![1]) * (q[0] - r.at(-2)![0]) <= 1e-9) r.pop();
      r.push(q);
    }
    return r.slice(0, -1);
  };
  return [...media(p), ...media(p.reverse())];
}
const caja = (x0: number, y0: number, x1: number, y1: number): Trozo => ({ recto: true, puntos: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });

/** La cruz de las BR2, en franjas verticales: así los huecos de las esquinas quedan libres para otras piezas. */
function franjas({ entidades }: PiezaBolsa): Trozo[] {
  const corte = entidades.lineas.filter(l => l.capa === 'DISCO1');
  const xs = [...new Set(corte.flatMap(l => [l.x1, l.x2]))].sort((a, b) => a - b);
  return xs.slice(1).map((x1, i) => {
    const x0 = xs[i], medio = (x0 + x1) / 2;
    const ys = corte.filter(l => l.y1 === l.y2 && Math.min(l.x1, l.x2) < medio && Math.max(l.x1, l.x2) > medio).map(l => l.y1);
    return caja(x0, Math.min(...ys), x1, Math.max(...ys));
  });
}

/** La cordura curva, en gajos que siempre cubren un poco más que la pieza, nunca menos. */
function gajos({ entidades, h }: PiezaBolsa): Trozo[] {
  const [dentro, fuera] = [...entidades.arcos].sort((a, b) => a.r - b.r);
  const punto = (a: typeof dentro, t: number, crece = 1): Punto => {
    const g = (a.desde + (a.hasta - a.desde) * t) * Math.PI / 180;
    return [a.x + a.r * crece * Math.cos(g), a.y + a.r * crece * Math.sin(g)];
  };
  const crece = 1 / Math.cos((fuera.hasta - fuera.desde) / TRAMOS_CURVA / 2 * Math.PI / 180);
  return Array.from({ length: TRAMOS_CURVA }, (_, i) => {
    const [a, b] = [i / TRAMOS_CURVA, (i + 1) / TRAMOS_CURVA];
    const puntos = [punto(dentro, a), punto(dentro, b), punto(fuera, a, crece), punto(fuera, b, crece)]
      .map(([x, y]): Punto => [x, Math.min(h, Math.max(0, y))]);
    return { recto: false, puntos: envolvente(puntos) };
  });
}

function trozosDe(p: PiezaBolsa): Trozo[] {
  if (p.forma === 'cruz') return franjas(p);
  if (p.forma === 'curva') return gajos(p);
  if (p.forma === 'rectangulo') return [caja(0, 0, p.w, p.h)];
  const r = p.w / 2, fuera = r / Math.cos(Math.PI / LADOS_DISCO);
  return [{ recto: false, puntos: Array.from({ length: LADOS_DISCO }, (_, i): Punto => {
    const g = (i + .5) * 2 * Math.PI / LADOS_DISCO;
    return [r + fuera * Math.cos(g), r + fuera * Math.sin(g)];
  }) }];
}

let siguiente = 0;
/** Las posturas distintas de una pieza. El disco solo tiene una y lo recto, dos. */
export function siluetas(p: PiezaBolsa): Silueta[] {
  const giros: Giro[] = p.forma === 'disco' ? [0] : p.forma === 'curva' ? [0, 90, 180, 270] : p.w === p.h ? [0] : [0, 90];
  const base = trozosDe(p);
  return giros.map(giro => {
    const gira = ([x, y]: Punto): Punto => giro === 0 ? [x, y] : giro === 90 ? [p.h - y, x] : giro === 180 ? [p.w - x, p.h - y] : [y, p.w - x];
    const tumbada = giro % 180 !== 0;
    return { id: siguiente++, giro, w: tumbada ? p.h : p.w, h: tumbada ? p.w : p.h, trozos: base.map(t => ({ ...t, puntos: t.puntos.map(gira) })) };
  });
}

/** Lo que `a` no puede moverse en x respecto a `b` estando `dy` más arriba. */
function choque(suma: Punto[], dy: number): Tramo | null {
  let desde = Infinity, hasta = -Infinity;
  for (let i = 0; i < suma.length; i++) {
    const [x1, y1] = suma[i], [x2, y2] = suma[(i + 1) % suma.length];
    if (Math.max(y1, y2) < dy || Math.min(y1, y2) > dy) continue;
    const xs = y1 === y2 ? [x1, x2] : [x1 + (x2 - x1) * (dy - y1) / (y2 - y1)];
    desde = Math.min(desde, ...xs); hasta = Math.max(hasta, ...xs);
  }
  return hasta - desde > EPS ? [desde + EPS / 2, hasta - EPS / 2] : null;
}

function unir(tramos: Tramo[]): Tramo[] {
  const unidos: Tramo[] = [];
  for (const [a, b] of tramos.sort((p, q) => p[0] - q[0])) {
    const u = unidos.at(-1);
    if (u && a <= u[1]) u[1] = Math.max(u[1], b); else unidos.push([a, b]);
  }
  return unidos;
}

/** Dos siluetas y sus choques ya calculados, por altura. */
export interface Pareja { a: Silueta; b: Silueta; par: number; porAltura: Map<number, Tramo[]> }
const NINGUNO: Tramo[] = [];

/** Choques entre siluetas, guardados: en un pedido se repiten miles de veces los mismos. */
export class Choques {
  private readonly sumas = new Map<number, { y0: number; y1: number; puntos: Punto[] }[]>();
  private readonly vistos = new Map<number, Pareja>();
  /** `separacion`: entre una pieza curva y cualquier otra. Las rectas comparten la raya de corte. */
  private readonly separacion: number;
  constructor(separacion: number) { this.separacion = separacion; }

  /** Se busca una vez por pareja y no en cada altura: al colocar una pieza se prueban decenas. */
  pareja(a: Silueta, b: Silueta): Pareja {
    const par = a.id * 100003 + b.id;
    let p = this.vistos.get(par);
    if (!p) this.vistos.set(par, p = { a, b, par, porAltura: new Map() });
    return p;
  }

  entre({ a, b, par, porAltura }: Pareja, dy: number): Tramo[] {
    if (dy >= b.h + this.separacion || dy <= -a.h - this.separacion) return NINGUNO;
    const clave = Math.round(dy * 100);
    let tramos = porAltura.get(clave);
    if (!tramos) {
      tramos = [];
      for (const s of this.suma(a, b, par)) {
        const t = dy <= s.y0 + EPS || dy >= s.y1 - EPS ? null : choque(s.puntos, dy);
        if (t) tramos.push(t);
      }
      porAltura.set(clave, tramos = unir(tramos));
    }
    return tramos;
  }

  private suma(a: Silueta, b: Silueta, par: number) {
    let r = this.sumas.get(par);
    if (r) return r;
    r = b.trozos.flatMap(q => a.trozos.map(p => {
      let puntos = envolvente(q.puntos.flatMap(([x, y]) => p.puntos.map(([u, v]): Punto => [x - u, y - v])));
      if (!p.recto || !q.recto) {
        const g = this.separacion / Math.cos(Math.PI / 16);
        puntos = envolvente(puntos.flatMap(([x, y]) => Array.from({ length: 16 }, (_, i): Punto =>
          [x + g * Math.cos((i + .5) * Math.PI / 8), y + g * Math.sin((i + .5) * Math.PI / 8)])));
      }
      const ys = puntos.map(q2 => q2[1]);
      return { y0: Math.min(...ys), y1: Math.max(...ys), puntos };
    }));
    this.sumas.set(par, r);
    return r;
  }
}
