import type { CortePuertas } from './tipos.ts';

// Reparto de una lona en varios rollos (Iván, 22/12/2026, AR2605997): si se pone el largo que trae el rollo, ningún
// corte pasa de él. Todo en mm.

const EPS = .001;
export type BloqueCorte = { x: number; largo: number; piezas: number[] };

/** Los trozos del corte entre costados limpios: por ahí se puede cambiar de rollo sin partir ninguna pieza. */
export function bloquesDelCorte(piezas: Array<{ x: number; w: number }>): BloqueCorte[] {
  const bloques: BloqueCorte[] = [];
  for (const i of piezas.map((_, k) => k).sort((a, b) => piezas[a].x - piezas[b].x || a - b)) {
    const { x, w } = piezas[i], ultimo = bloques.at(-1);
    if (!ultimo || x >= ultimo.x + ultimo.largo - EPS) bloques.push({ x, largo: w, piezas: [i] });
    else { ultimo.largo = Math.max(ultimo.largo, x + w - ultimo.x); ultimo.piezas.push(i); }
  }
  return bloques;
}

/** Los bloques que más llenan un rollo sin pasarse. */
function llenar(largos: number[], libres: number[], limite: number): number[] {
  // Por milímetros enteros hacia arriba: nunca se pasa del límite.
  const tope = Math.floor(limite + EPS), ultimo = new Int32Array(tope + 1).fill(-1);
  let alcanzado = 0;
  ultimo[0] = -2;
  libres.forEach((i, k) => {
    const w = Math.ceil(largos[i] - EPS);
    for (let s = Math.min(alcanzado + w, tope); s >= w; s--) if (ultimo[s] === -1 && ultimo[s - w] !== -1) ultimo[s] = k;
    alcanzado = Math.min(alcanzado + w, tope);
  });
  let s = tope;
  while (ultimo[s] === -1) s--;
  const elegidos: number[] = [];
  for (; s > 0; s -= Math.ceil(largos[libres[ultimo[s]]] - EPS)) elegidos.push(libres[ultimo[s]]);
  return elegidos.reverse();
}

/**
 * Reparte los bloques en rollos: los menos posibles, los primeros lo más llenos posible y el sobrante junto en el
 * último. Se comparan dos maneras, llenar cada rollo al máximo y poner primero los bloques largos, porque la primera
 * alguna vez gasta un rollo de más. `null` si algún bloque no entra.
 */
export function repartirBloques(largos: number[], limite: number): number[][] | null {
  if (largos.some(w => Math.ceil(w - EPS) > limite + EPS)) return null;
  const suma = (r: number[]) => r.reduce((s, i) => s + Math.ceil(largos[i] - EPS), 0);
  const llenos: number[][] = [];
  let libres = largos.map((_, i) => i);
  while (libres.length) {
    const rollo = llenar(largos, libres, limite);
    llenos.push(rollo);
    libres = libres.filter(i => !rollo.includes(i));
  }
  const porLargo: number[][] = [];
  for (const i of largos.map((_, k) => k).sort((a, b) => largos[b] - largos[a] || a - b)) {
    const rollo = porLargo.find(r => suma(r) + Math.ceil(largos[i] - EPS) <= limite + EPS);
    if (rollo) rollo.push(i); else porLargo.push([i]);
  }
  const mejor = porLargo.length < llenos.length ? porLargo : llenos;
  return mejor.map(r => r.sort((a, b) => a - b)).sort((a, b) => suma(b) - suma(a));
}

const metros = (mm: number) => (mm / 1000).toFixed(2).replace('.', ',');

/** Numera los rollos y lo dice en el renglón del material, en el plano y en el DXF. */
export function numerarRollos(rollos: CortePuertas[]): CortePuertas[] {
  rollos.forEach((c, i) => {
    c.tramoRollo = { numero: i + 1, total: rollos.length };
    const titulo = c.entidades.textos.find(t => t.capa === 'texto' && t.valor === c.material);
    if (titulo) titulo.valor = `${c.material} · ROLLO ${i + 1} DE ${rollos.length} · ${metros(c.largo)} M`;
  });
  return rollos;
}
