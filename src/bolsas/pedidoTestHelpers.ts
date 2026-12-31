import { beforeAll, describe, expect, it } from 'vitest';
import { dxfACmt } from '../cmt/index.ts';
import { cortePedido, type LineaBolsas } from './pedido.ts';
import { piezasBolsa } from './piezas.ts';
import { leerReferencia } from './referencia.ts';
import type { PiezaPuesta } from './rollo.ts';
import type { Patron } from './tipos.ts';

export const linea = (codigo: string, cantidad: number, patron: Patron, color = 'AZUL 941'): LineaBolsas => ({ referencia: leerReferencia(codigo)!, cantidad, patron, color });
const metros = (c: ReturnType<typeof cortePedido>) => c.rollos.map(r => r.largo / 1000);

/** Puntos del contorno de una pieza ya puesta, metidos 1 mm hacia dentro. */
function dentro(p: PiezaPuesta, x: number, y: number): boolean {
  let u = x - p.x, v = y - p.y;
  const { w, h, forma, entidades } = p.pieza;
  if (p.giro === 90) [u, v] = [v, h - u]; else if (p.giro === 180) [u, v] = [w - u, h - v]; else if (p.giro === 270) [u, v] = [w - v, u];
  if (u < 1 || v < 1 || u > w - 1 || v > h - 1) return false;
  if (forma === 'disco') return Math.hypot(u - w / 2, v - w / 2) < w / 2 - 1;
  if (forma === 'curva') {
    const [a, b] = [...entidades.arcos].sort((q, r) => q.r - r.r);
    const g = Math.atan2(v - b.y, u - b.x) * 180 / Math.PI;
    return Math.hypot(u - a.x, v - a.y) > a.r + 1 && Math.hypot(u - b.x, v - b.y) < b.r - 1 && g > b.desde + .1 && g < b.hasta - .1;
  }
  if (forma === 'cruz') {
    const l = entidades.lineas.filter(q => q.capa === 'DISCO1' && q.y1 === q.y2 && Math.min(q.x1, q.x2) < u && Math.max(q.x1, q.x2) > u).map(q => q.y1);
    return v > Math.min(...l) + 1 && v < Math.max(...l) - 1;
  }
  return true;
}

/** Recorre el rollo en una rejilla y cuenta los puntos que caen en dos piezas. */
function pisadas(puestas: PiezaPuesta[]): number {
  let n = 0;
  for (const p of puestas) for (const q of puestas) {
    if (p === q) continue;
    const x0 = Math.max(p.x, q.x), x1 = Math.min(p.x + p.w, q.x + q.w), y0 = Math.max(p.y, q.y), y1 = Math.min(p.y + p.h, q.y + q.h);
    for (let x = x0 + 1.5; x < x1; x += 7) for (let y = y0 + 1.5; y < y1; y += 7) if (dentro(p, x, y) && dentro(q, x, y)) n++;
  }
  return n;
}

/** Lo que tiene que cumplir el corte de cualquier pedido. `oficina`: metros de PVC y de cordura que gastó, medidos en su CMT de maqcorte. */
export const comprobarPedido = ({ pedido, lineas, oficina }: { pedido: string; lineas: LineaBolsas[]; oficina?: [number, number] }) => describe(`corte de ${pedido}`, () => {
  // Aquí y no al cargar el fichero: así Vitest sabe lo que tarda y lo lanza de los primeros, no solo al final.
  let c: ReturnType<typeof cortePedido>;
  beforeAll(() => { c = cortePedido(lineas); }, 60_000);

  it('lleva todas las piezas dentro del rollo y sin pisarse', () => {
    const bolsas = lineas.reduce((s, l) => s + l.cantidad, 0);
    expect(c.rollos.map(r => r.tela)).toEqual(['pvc', 'cordura']);
    expect(c.rollos[1].puestas).toHaveLength(bolsas);
    // Cada línea, con todas sus piezas y ninguna de otra.
    lineas.forEach((l, n) => {
      const suyas = c.rollos.flatMap(r => r.puestas.filter((_, i) => r.deLinea[i] === n)).map(p => `${p.pieza.clave} ${p.pieza.w}×${p.pieza.h}`).sort();
      const debidas = Array.from({ length: l.cantidad }, () => piezasBolsa(l.referencia, l.patron).piezas.map(p => `${p.clave} ${p.w}×${p.h}`)).flat().sort();
      expect(suyas).toEqual(debidas);
    });
    for (const r of c.rollos) {
      for (const p of r.puestas) {
        expect(p.x).toBeGreaterThanOrEqual(0); expect(p.y).toBeGreaterThanOrEqual(0);
        // Solo se pasa del rollo la que por sí sola no cabe: la cordura de Ø45 reforzada.
        if (p.h > r.ancho) expect([p.y, Math.floor(p.h), p.pieza.clave]).toEqual([0, 1605, 'cordura']);
        else expect(p.y + p.h).toBeLessThanOrEqual(r.ancho + .001);
        expect(p.x + p.w).toBeLessThanOrEqual(r.largo + .01);
      }
      expect(pisadas(r.puestas)).toBe(0);
    }
  });

  it('no deja raya en el orillo ni corta dos veces la misma recta', () => {
    for (const { entidades: { lineas: ls }, ancho } of c.rollos) {
      const corte = ls.filter(l => l.capa === 'DISCO1');
      expect(corte.filter(l => l.y1 === l.y2 && (l.y1 < .01 || Math.abs(l.y1 - ancho) < .01))).toEqual([]);
      const pisan = corte.filter((a, i) => corte.some((b, j) => j > i && (['x', 'y'] as const).some(e => {
        const o = e === 'x' ? 'y' : 'x', k = (l: typeof a, n: 1 | 2, q: 'x' | 'y') => l[`${q}${n}`];
        return Math.abs(k(a, 1, e) - k(a, 2, e)) < .01 && Math.abs(k(b, 1, e) - k(b, 2, e)) < .01 && Math.abs(k(a, 1, e) - k(b, 1, e)) < .02
          && Math.min(Math.max(k(a, 1, o), k(a, 2, o)), Math.max(k(b, 1, o), k(b, 2, o))) - Math.max(Math.min(k(a, 1, o), k(a, 2, o)), Math.min(k(b, 1, o), k(b, 2, o))) > .1;
      })));
      expect(pisan).toEqual([]);
    }
  });

  it('pasa a CMT sin dudas', () => {
    const { cmt, dudas } = dxfACmt(c.dxf, { sinLeyenda: true });
    expect(dudas).toEqual([]);
    expect(cmt).not.toBeNull();
  });

  if (oficina) it('no gasta más rollo que la oficina', () => {
    const [pvc, cordura] = metros(c);
    expect(pvc).toBeLessThanOrEqual(oficina[0]);
    expect(cordura).toBeLessThanOrEqual(oficina[1]);
  });
});
