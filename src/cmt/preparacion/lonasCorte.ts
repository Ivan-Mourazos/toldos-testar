import { number, value } from '../dxf.ts';
import type { EntidadDxf } from '../tipos.ts';
import { cajaPieza } from './marco.ts';
import type { Caja, Pieza } from './tipos.ts';

/** Cota de un plano, en mm: dos puntos de definición (13 y 14) y el eje en el que mide. */
export interface CotaPlano { eje: 'x' | 'y'; a: { x: number; y: number }; b: { x: number; y: number }; largo: number }
export interface TextoPlano { x: number; y: number; texto: string }
/**
 * Un trozo de lona del corte: piezas juntas, separadas de las demás por un hueco que ninguna cota abarca.
 * `largoMm` es lo que gasta del rollo (la cota que lo mide, o su caja si no la tiene) y `textos` lo que pone dentro.
 */
export interface TramoCorte { anchoMm: number; altoMm: number; largoMm: number; porCota: boolean; textos: string[] }

const HUECO_MM = 500, TEXTO_CERCA_MM = 1000, COTA_CERCA_MM = 100;
// Ningún rollo pasa de 3,20 m de ancho: un corte más alto que esto, y más alto que largo, está dibujado de pie.
const ANCHO_ROLLO_MAX_MM = 3300;
/** El rollo va a lo largo de la x, salvo en los cortes dibujados de pie. */
export const dibujadoDePie = ({ anchoMm, altoMm }: Pick<TramoCorte, 'anchoMm' | 'altoMm'>) => altoMm > anchoMm && altoMm > ANCHO_ROLLO_MAX_MM;
const distancia = (p: { x: number; y: number }, c: Caja) => Math.hypot(Math.max(c.x0 - p.x, 0, p.x - c.x1), Math.max(c.y0 - p.y, 0, p.y - c.y1));

/** Cotas lineales del espacio modelo (giradas a 0/90° o alineadas casi rectas), pasadas a mm con `k`. */
export function cotasDelPlano(entidades: EntidadDxf[], k: number): CotaPlano[] {
  const out: CotaPlano[] = [];
  for (const e of entidades) {
    if (e.type !== 'DIMENSION' || number(e, 67)) continue;
    const tipo = number(e, 70) & 7;
    if (tipo !== 0 && tipo !== 1) continue;
    const a = { x: number(e, 13) * k, y: number(e, 23) * k }, b = { x: number(e, 14) * k, y: number(e, 24) * k };
    const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
    let eje: 'x' | 'y' | null = null;
    if (tipo === 0) {
      const giro = ((number(e, 50) % 180) + 180) % 180;
      eje = giro < 0.5 || giro > 179.5 ? 'x' : Math.abs(giro - 90) < 0.5 ? 'y' : null;
    } else eje = dy <= 0.01 * dx ? 'x' : dx <= 0.01 * dy ? 'y' : null;
    if (!eje) continue;
    const largo = eje === 'x' ? dx : dy;
    if (largo > 1) out.push({ eje, a, b, largo });
  }
  return out;
}

/** Cota para la vista previa, en mm: lo que mide (a → b), dónde va su línea y el número que pone el CAD. */
export interface CotaVista { eje: 'x' | 'y'; a: { x: number; y: number }; b: { x: number; y: number }; linea: { x: number; y: number }; texto: string }

/**
 * Las cotas lineales que caen dentro de `caja` (unidades del plano), en mm con `k`, para enseñarlas en la vista previa.
 * El número es el del CAD: la medida guardada en la cota (42) o el texto que le hayan puesto encima.
 */
export function cotasParaVista(entidades: EntidadDxf[], k: number, caja?: Caja): CotaVista[] {
  const out: CotaVista[] = [];
  for (const e of entidades) {
    if (e.type !== 'DIMENSION' || number(e, 67)) continue;
    const a = { x: number(e, 13), y: number(e, 23) }, b = { x: number(e, 14), y: number(e, 24) };
    if (caja && ![a, b].every(p => dentro(p, caja))) continue;
    const [cota] = cotasDelPlano([e], k);
    if (!cota) continue;
    const medida = Number(value(e, 42));
    const numero = Number.isFinite(medida) && medida > 0
      ? (Math.round(medida * 100) / 100).toLocaleString('es-ES') : (cota.largo / k).toLocaleString('es-ES');
    const encima = textoLimpio([[1, value(e, 1)]]);
    const texto = !encima ? numero : encima.replace('<>', numero);
    out.push({ eje: cota.eje, a: cota.a, b: cota.b, linea: { x: number(e, 10) * k, y: number(e, 20) * k }, texto });
  }
  return out;
}

/** Texto legible de un TEXT/MTEXT: sin códigos de formato de MTEXT. */
export function textoLimpio(pares: [number, string][]): string {
  const crudo = pares.filter(([c]) => c === 3).map(([, v]) => v).join('') + (pares.find(([c]) => c === 1)?.[1] ?? '');
  return crudo
    .replace(/\\[Pp]/g, ' ')
    .replace(/\\[A-Za-z][^;\\{}]*;/g, '')
    .replace(/\\[LlOoKk]/g, '')
    .replace(/[{}]/g, '')
    .replace(/%%[Cc]/g, 'Ø')
    .replace(/%%[DdPp]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const crecer = (c: Caja, m: number): Caja => ({ x0: c.x0 - m, y0: c.y0 - m, x1: c.x1 + m, y1: c.y1 + m });
const dentro = (p: { x: number; y: number }, c: Caja) => p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1;
const tocan = (a: Caja, b: Caja) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

const unir = (a: Caja, b: Caja): Caja => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

/**
 * Junta los trozos que son del mismo rollo aunque haya huecos entre las piezas (AR2606101, piscina de 21,95 m):
 * los que quedan entre los dos extremos de una cota que va del principio de uno al final de otro de la misma fila,
 * y los que caen dentro de otro (los taladros sueltos en medio de un paño).
 */
function juntarRollos(trozos: Caja[], cotas: CotaPlano[]): Caja[] {
  let cajas = [...trozos];
  const juntar = (esDelRollo: (c: Caja) => boolean) => {
    const suyas = cajas.filter(esDelRollo);
    if (suyas.length > 1) cajas = [...cajas.filter(c => !suyas.includes(c)), suyas.reduce(unir)];
  };
  // El trozo que empieza (o acaba) donde el extremo de la cota; si hay varias filas, la más cercana.
  const enExtremo = (p: { x: number; y: number }, lado: 'x0' | 'x1') => cajas
    .filter(c => Math.abs(c[lado] - p.x) <= COTA_CERCA_MM && distancia(p, c) <= HUECO_MM)
    .sort((a, b) => distancia(p, a) - distancia(p, b))[0];
  for (const cota of cotas) {
    if (cota.eje !== 'x') continue;
    const [izquierda, derecha] = cota.a.x <= cota.b.x ? [cota.a, cota.b] : [cota.b, cota.a];
    const primero = enExtremo(izquierda, 'x0'), ultimo = enExtremo(derecha, 'x1');
    if (!primero || !ultimo || primero === ultimo || primero.y0 > ultimo.y1 || ultimo.y0 > primero.y1) continue;
    const rollo = unir(primero, ultimo);
    juntar(c => c.x0 >= rollo.x0 && c.x1 <= rollo.x1 && c.y0 <= rollo.y1 && c.y1 >= rollo.y0);
  }
  for (const grande of [...cajas]) {
    if (cajas.includes(grande)) juntar(c => c.x0 >= grande.x0 && c.x1 <= grande.x1 && c.y0 >= grande.y0 && c.y1 <= grande.y1);
  }
  return cajas;
}

/**
 * Agrupa las piezas del corte (en mm) en tramos separados por huecos de más de 50 cm, junta los que una cota
 * mide como un solo rollo y les asigna la cota que los mide a lo largo y los textos más cercanos (a menos de 1 m).
 */
export function tramosDelCorte(piezas: Pieza[], textos: TextoPlano[], cotas: CotaPlano[]): TramoCorte[] {
  const cajas = piezas.filter(p => p.tipo !== 'texto').map(cajaPieza);
  const padre = cajas.map((_, i) => i);
  const raiz = (i: number): number => padre[i] === i ? i : (padre[i] = raiz(padre[i]));
  const orden = cajas.map((_, i) => i).sort((a, b) => cajas[a].x0 - cajas[b].x0);
  for (let i = 0; i < orden.length; i++) {
    const a = crecer(cajas[orden[i]], HUECO_MM / 2);
    for (let j = i + 1; j < orden.length && cajas[orden[j]].x0 - HUECO_MM / 2 <= a.x1; j++) {
      if (tocan(a, crecer(cajas[orden[j]], HUECO_MM / 2))) padre[raiz(orden[j])] = raiz(orden[i]);
    }
  }
  const grupos = new Map<number, Caja>();
  cajas.forEach((c, i) => {
    const r = raiz(i), g = grupos.get(r);
    grupos.set(r, g ? unir(g, c) : { ...c });
  });
  const tramos = juntarRollos([...grupos.values()], cotas).sort((a, b) => a.x0 - b.x0 || b.y1 - a.y1);
  // Cada texto va al tramo más cercano (el de la lona suele estar encima o al lado del corte).
  const suyos = tramos.map(() => [] as string[]);
  for (const t of textos) {
    let mejor = -1, d = TEXTO_CERCA_MM;
    tramos.forEach((c, i) => { const di = distancia(t, c); if (di <= d) { mejor = i; d = di; } });
    if (mejor >= 0 && t.texto && !suyos[mejor].includes(t.texto)) suyos[mejor].push(t.texto);
  }
  return tramos.map((caja, i) => {
    const ancho = caja.x1 - caja.x0, alto = caja.y1 - caja.y0;
    // Un trozo de 90 cm en un rollo de 3 m gasta 0,90, no 3 (AR2605887).
    const eje = dibujadoDePie({ anchoMm: ancho, altoMm: alto }) ? 'y' : 'x', lado = eje === 'x' ? ancho : alto;
    const margen = Math.max(100, 0.03 * lado), zona = crecer(caja, margen);
    const medidas = cotas.filter(c => c.eje === eje && Math.abs(c.largo - lado) <= 2 * margen
      && dentro(c.a, zona) && dentro(c.b, zona));
    const cota = medidas.reduce<CotaPlano | null>((m, c) => !m || c.largo > m.largo ? c : m, null);
    return {
      anchoMm: Math.round(ancho), altoMm: Math.round(alto),
      largoMm: Math.round(cota?.largo ?? lado), porCota: !!cota,
      textos: suyos[i],
    };
  });
}
