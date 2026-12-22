import { describe, expect, it } from 'vitest';
import { calcularPiscina, contornoRejilla } from './calcular.ts';
import { AR2605269, AR2605710 } from './casos.ts';
import { ranurasDesague } from './desagues.ts';
import { caja, girar } from './geometria.ts';
import { SOLAPE } from './panos.ts';
import type { FichaPiscina } from './tipos.ts';

const rejilla = (ficha: FichaPiscina, largo: number, distancia: number): FichaPiscina =>
  ({ ...ficha, rejilla: { ancho: 30, largo, lado: 0, distancia, material: 'PANPISCINA' } });

describe('ranuras de desagüe', () => {
  it('van en zigzag cada 10 cm, como en el AR.26.05269', () => {
    const ficha = rejilla(AR2605269, 767, 218), calculo = calcularPiscina(ficha);
    const todas = ranurasDesague(ficha, calculo, null);
    // El plano de la oficina lleva 76, la primera a 5 cm del extremo.
    expect(todas).toHaveLength(76);
    const { x0, y0 } = caja(contornoRejilla(calculo.hecha, ficha.rejilla!)!);
    expect(todas.slice(0, 5).map(r => [r.centro[0] - x0, r.centro[1] - y0].map(v => Math.round(v * 10) / 10)))
      .toEqual([[5, 22.5], [15, 15], [25, 7.5], [35, 15], [45, 22.5]]);
  });

  it.each([['rectángulo', rejilla(AR2605269, 767, 218)], ['polígono', rejilla(AR2605710, 400, 150)]])('ninguna toca un empate: %s', (_n, ficha) => {
    const calculo = calcularPiscina(ficha), reparto = calculo.reparto!;
    const ranuras = ranurasDesague(ficha, calculo, reparto), { y0 } = caja(girar(calculo.corte, -reparto.angulo));
    expect(ranuras.length).toBeGreaterThan(30);
    expect(ranuras.length).toBeLessThanOrEqual(ranurasDesague(ficha, calculo, null).length);
    for (const r of ranuras) {
      const b = caja(girar(r.contorno, -reparto.angulo));
      for (let k = 1; k < reparto.panos.length; k++) {
        const abajo = y0 + k * (ficha.lona.rollo - SOLAPE);
        expect(b.y1 <= abajo || b.y0 >= abajo + SOLAPE).toBe(true);
      }
    }
  });

  it.each([
    ['5269, empate a lo largo de la rejilla', rejilla(AR2605269, 767, 218)],
    ['5269, empates cruzados', { ...rejilla(AR2605269, 767, 218), reparto: 'corto' }],
    ['5710, rollos en oblicuo', rejilla(AR2605710, 400, 150)],
    ['5710, empate dentro de la rejilla', rejilla(AR2605710, 400, 235)],
  ])('las que caen en un empate se apartan lo justo, sin perder ninguna: %s', (_n, ficha) => {
    const calculo = calcularPiscina(ficha), todas = ranurasDesague(ficha, calculo, null), puestas = ranurasDesague(ficha, calculo, calculo.reparto);
    expect(puestas).toHaveLength(todas.length);
    const giro = todas[0].giro, r = caja(girar(contornoRejilla(calculo.hecha, ficha.rejilla!)!, -giro));
    const cajas = puestas.map(p => caja(girar(p.contorno, -giro)));
    puestas.forEach((p, i) => {
      expect(Math.hypot(p.centro[0] - todas[i].centro[0], p.centro[1] - todas[i].centro[1])).toBeLessThan(7);
      expect(cajas[i].x0 >= r.x0 - 1e-6 && cajas[i].x1 <= r.x1 + 1e-6 && cajas[i].y0 >= r.y0 - 1e-6 && cajas[i].y1 <= r.y1 + 1e-6).toBe(true);
      for (const c of cajas.slice(i + 1)) expect(Math.max(c.x0 - cajas[i].x1, cajas[i].x0 - c.x1, c.y0 - cajas[i].y1, cajas[i].y0 - c.y1)).toBeGreaterThanOrEqual(2 - 1e-6);
    });
  });

  it('sin rejilla no hay ranuras', () => {
    expect(ranurasDesague(AR2605269, calcularPiscina(AR2605269), null)).toEqual([]);
  });
});
