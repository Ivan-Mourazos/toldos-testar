import { contornoRejilla } from './calcular.ts';
import { caja, girar } from './geometria.ts';
import { SOLAPE } from './panos.ts';
import type { CalculoPiscina, FichaPiscina, Punto, RepartoPanos } from './tipos.ts';

// Bajo la rejilla la máquina corta ranuras en la lona para que salga el agua. Medidas de los planos de la oficina
// (AR.26.05269, AR.26.05710 y AR.26.05207): 5 × 2 cm con las puntas redondas, cada 10 cm y en zigzag a tres alturas.
export const LARGO_RANURA = 5;
export const ANCHO_RANURA = 2;
const PASO = 10;
/** Aire entre una ranura y la soldadura de un empate. */
const AIRE_EMPATE = 1;
/** Lona que queda como mínimo entre dos ranuras. */
const AIRE_RANURAS = 2;

export interface RanuraDesague {
  centro: Punto;
  /** Giro de su largo, en grados. */
  giro: number;
  /** Rectángulo que ocupa; las puntas son medios círculos de radio ANCHO_RANURA / 2 por dentro de él. */
  contorno: Punto[];
}

/** El trazo de una ranura sobre la lona: polilínea cerrada con las dos puntas redondas. */
export function trazoRanura({ centro, giro }: RanuraDesague): { puntos: Punto[]; curvas: number[] } {
  const l = (LARGO_RANURA - ANCHO_RANURA) / 2, h = ANCHO_RANURA / 2;
  return { puntos: girar([[-l, -h], [l, -h], [l, h], [-l, h]], giro).map(([x, y]): Punto => [x + centro[0], y + centro[1]]), curvas: [0, 1, 0, 1] };
}

/**
 * Las ranuras sobre la lona. La que caería en un empate del reparto se aparta lo justo dentro de la rejilla: salen las mismas
 * que en los planos de la oficina y ninguna debilita la soldadura (Iván, 22/12/2026).
 */
export function ranurasDesague(ficha: FichaPiscina, calculo: Pick<CalculoPiscina, 'hecha' | 'corte'>, reparto: RepartoPanos | null): RanuraDesague[] {
  const { rejilla } = ficha, esquinas = rejilla && contornoRejilla(calculo.hecha, rejilla);
  if (!rejilla || !esquinas) return [];
  const [a, b] = esquinas, giro = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const l = LARGO_RANURA / 2, h = ANCHO_RANURA / 2;
  // Los sitios se miden desde la esquina de la rejilla, x a lo largo e y a lo ancho.
  const poner = (puntos: Punto[]) => girar(puntos, giro).map(([x, y]): Punto => [x + a[0], y + a[1]]);
  const ranura = ([x, y]: Punto): RanuraDesague => ({ centro: poner([[x, y]])[0], giro,
    contorno: poner([[x - l, y - h], [x + l, y - h], [x + l, y + h], [x - l, y + h]]) });
  const alturas = [3, 2, 1, 2].map(cuarto => cuarto * rejilla.ancho / 4), sitios: Punto[] = [];
  for (let i = 0; PASO / 2 + i * PASO <= rejilla.largo - PASO / 2 + 1e-6; i++) sitios.push([PASO / 2 + i * PASO, alturas[i % 4]]);
  if (!reparto) return sitios.map(ranura);

  const { y0 } = caja(girar(calculo.corte, -reparto.angulo));
  // Las franjas que no puede tocar ninguna ranura: cada solape con su aire.
  const franjas = reparto.panos.slice(1).map((_, i) => y0 + (i + 1) * (ficha.lona.rollo - SOLAPE))
    .map(e => [e - AIRE_EMPATE, e + SOLAPE + AIRE_EMPATE]);
  const ocupa = (p: Punto) => caja(girar(ranura(p).contorno, -reparto.angulo));
  const pisada = (p: Punto) => { const c = ocupa(p); return franjas.find(([f0, f1]) => c.y1 > f0 + 1e-6 && c.y0 < f1 - 1e-6); };
  const cabe = ([x, y]: Punto) => x >= l && x <= rejilla.largo - l && y >= h && y <= rejilla.ancho - h;
  const suelta = ([x, y]: Punto, i: number) => sitios.every(([x2, y2], j) => i === j
    || Math.abs(x - x2) >= LARGO_RANURA + AIRE_RANURAS - 1e-6 || Math.abs(y - y2) >= ANCHO_RANURA + AIRE_RANURAS - 1e-6);
  const g = (giro - reparto.angulo) * Math.PI / 180;
  sitios.forEach((sitio, i) => {
    const franja = pisada(sitio);
    if (!franja) return;
    const c = ocupa(sitio), [x, y] = sitio;
    const apartadas = [franja[1] - c.y0, franja[0] - c.y1].flatMap(falta => [
      { cuanto: falta / Math.sin(g), hasta: (t: number): Punto => [x + t, y] },
      { cuanto: falta / Math.cos(g), hasta: (t: number): Punto => [x, y + t] },
    ]).filter(m => Number.isFinite(m.cuanto)).sort((m, n) => Math.abs(m.cuanto) - Math.abs(n.cuanto)).map(m => m.hasta(m.cuanto));
    const nuevo = apartadas.find(p => cabe(p) && !pisada(p) && suelta(p, i));
    if (nuevo) sitios[i] = nuevo;
  });
  // Solo se pierde la que no tiene sitio: una rejilla muy estrecha justo encima de un empate.
  return sitios.filter(p => !pisada(p)).map(ranura);
}
