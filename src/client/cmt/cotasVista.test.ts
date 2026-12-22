import { describe, expect, it } from 'vitest';
import type { CotaVista } from '../../cmt/preparacion/lonasCorte.ts';
import type { ResultadoPreparacion } from '../../cmt/preparacion/index.ts';
import { colocarCotasSinSolapes } from './VistaPreparacion';

type Pieza = ResultadoPreparacion['vista'][number];
const texto = (valor: string, x: number, y: number, h: number) =>
  ({ tipo: 'texto', capa: 'texto', pares: [[1, valor], [10, x], [20, y], [40, h]] }) as unknown as Pieza;
const cota = (x0: number, x1: number, y: number, valor: string) =>
  ({ eje: 'x', a: { x: x0, y: 0 }, b: { x: x1, y: 0 }, linea: { x: (x0 + x1) / 2, y }, texto: valor }) as unknown as CotaVista;
const cruza = (raya: { a: { x: number; y: number }; b: { x: number; y: number } }, c: { x0: number; x1: number; y0: number; y1: number }) =>
  raya.a.y > c.y0 && raya.a.y < c.y1 && Math.min(raya.a.x, raya.b.x) < c.x1 && Math.max(raya.a.x, raya.b.x) > c.x0;

describe('Cotas de la vista previa del corte', () => {
  it('la raya del total no tacha los números de los paños ni el rótulo de la opción de abajo', () => {
    // Como la Lona Piscina: cuatro paños, el total justo debajo y el título de la opción 2 a poca distancia.
    const vista = [texto('CORTAR SOLO UNA DE LAS DOS OPCIONES', 0, -1690, 320)];
    const cotas = [cota(0, 19560, -600, '1956'), ...[0, 1, 2, 3].map(i => cota(i * 4890, (i + 1) * 4890, -300, '489'))];
    const g = colocarCotasSinSolapes(cotas, vista, 590);
    expect(g).toHaveLength(5);
    for (const parcial of g.slice(1)) expect(cruza(g[0].lineas[0], parcial.cajaNumero)).toBe(false);
    // El rótulo ocupa de -1690 hacia arriba lo que mide su letra.
    expect(g[0].lineas[0].a.y).toBeGreaterThan(-1370);
    // El número puede quedar al lado del rótulo, pero no encima.
    const largoRotulo = 36 * (320 / 0.716) * 0.55;
    expect(g[0].cajaNumero.y0 >= -1370 || g[0].cajaNumero.x0 >= largoRotulo).toBe(true);
  });

  it('si no hay sitio, devuelve igualmente todas las cotas', () => {
    const vista = Array.from({ length: 40 }, (_, i) => texto('TEXTO LARGO QUE LO OCUPA TODO SIN DEJAR HUECO', 0, -i * 300, 320));
    expect(colocarCotasSinSolapes([cota(0, 9000, -300, '900')], vista, 590)).toHaveLength(1);
  });
});
