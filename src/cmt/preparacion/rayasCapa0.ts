import { barridoArco, cajaPieza } from './marco.ts';
import { longitud, restar, TOL_MM } from './solapes.ts';
import { normGrados } from './hornear.ts';
import type { P, Pieza } from './tipos.ts';

type Linea = Extract<Pieza, { tipo: 'linea' }>;
export type DecisionCapa0 = 'cortar' | 'orillo';
/** Rayas seguidas de la capa 0 que cierran uno o varios paños, en mm. */
export interface RayasCapa0 { clave: string; mm: number; rayas: { a: P; b: P }[] }
export interface GrupoCapa0 extends RayasCapa0 { piezas: Linea[] }

const CUCHILLAS = ['DISCO1', 'DISCO2', 'CUTTER'];
const cerca = (p: P, q: P) => Math.hypot(p.x - q.x, p.y - q.y) <= TOL_MM;

function toca(p: P, q: Pieza): boolean {
  if (q.tipo === 'texto') return false;
  const c = cajaPieza(q);
  if (p.x < c.x0 - TOL_MM || p.x > c.x1 + TOL_MM || p.y < c.y0 - TOL_MM || p.y > c.y1 + TOL_MM) return false;
  if (q.tipo === 'arco') {
    const angulo = Math.atan2(p.y - q.c.y, p.x - q.c.x) * 180 / Math.PI;
    return Math.abs(Math.hypot(p.x - q.c.x, p.y - q.c.y) - q.r) <= TOL_MM && normGrados(angulo - q.desde) <= barridoArco(q) + 1e-6;
  }
  const dx = q.b.x - q.a.x, dy = q.b.y - q.a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.min(1, Math.max(0, ((p.x - q.a.x) * dx + (p.y - q.a.y) * dy) / l2)) : 0;
  return cerca(p, { x: q.a.x + t * dx, y: q.a.y + t * dy });
}

const alineadas = (p: Linea, q: Linea) => {
  const l = longitud(p);
  return [q.a, q.b].every(r => Math.abs((r.x - p.a.x) * (p.b.y - p.a.y) - (r.y - p.a.y) * (p.b.x - p.a.x)) / l <= TOL_MM);
};
const seguidas = (p: Linea, q: Linea) => alineadas(p, q) && [p.a, p.b].some(r => cerca(r, q.a) || cerca(r, q.b));

/**
 * Rayas de la capa 0 que van de una raya de corte a otra: cierran un paño y la máquina no las cortaría. En el AR2606014
 * y el AR2606015 (29/12/2026) eran el corte de arriba de seis paños y solo salía un aviso. Puede ser el orillo, que no
 * se corta, así que se pregunta. Las que ya van por encima de un corte no cuentan.
 */
export function buscarRayasCapa0(capa0: Pieza[], corte: Pieza[]): GrupoCapa0[] {
  const cuchillas = corte.filter(p => CUCHILLAS.includes(p.capa));
  const sueltas = capa0.flatMap((p): Linea[] => {
    if (p.tipo !== 'linea' || longitud(p) <= TOL_MM) return [];
    const a = cuchillas.find(q => toca(p.a, q)), b = a && cuchillas.find(q => toca(p.b, q));
    if (!a || !b) return [];
    if (!cuchillas.reduce<Pieza[]>((trozos, q) => trozos.flatMap(t => restar(t, q)), [p]).length) return [];
    return [{ ...p, capa: a.capa }];
  });
  const grupos: Linea[][] = [];
  for (const p of sueltas) {
    const juntos = grupos.filter(g => g.some(q => seguidas(p, q)));
    for (const g of juntos) grupos.splice(grupos.indexOf(g), 1);
    grupos.push([...juntos.flat(), p]);
  }
  return grupos.map(piezas => {
    const { a, b } = piezas[0];
    return { clave: [a.x, a.y, b.x, b.y].map(Math.round).join(','), mm: piezas.reduce((s, p) => s + longitud(p), 0),
      rayas: piezas.map(p => ({ a: p.a, b: p.b })), piezas };
  });
}
