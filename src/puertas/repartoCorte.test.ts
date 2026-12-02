import { describe, expect, it } from 'vitest';
import { repartirVentanasCorte } from './repartoCorte.ts';

describe('ventanas de un corte entero', () => {
  const rollo = { x0: 0, x1: 40, y0: 0, y1: 4 };
  const restos = { x0: 41.5, x1: 47, y0: 0, y1: 4 };
  const area = { x0: 9, x1: 288, y0: 134, y1: 202 };

  it('encuadra el rollo largo y los restos debajo, a la misma escala', () => {
    const { escala, ventanas } = repartirVentanasCorte([rollo, restos], area, 0);
    expect(ventanas.map(v => v.z)).toEqual([rollo, restos]);
    expect(ventanas.map(v => v.escala)).toEqual([escala, escala]);
    expect(escala).toBeCloseTo((279 - 4) / 40);
    expect(ventanas[1].centro[1]).toBeLessThan(ventanas[0].centro[1]);
  });

  it('usa la altura completa con el mismo margen al girar', () => {
    const { escala, ventanas } = repartirVentanasCorte([rollo], { x0: 150, x1: 288, y0: 34, y1: 202 }, 90, 'derecha');
    expect(escala).toBeCloseTo((168 - 4) / 40);
    expect(ventanas[0].giro).toBe(90);
    expect(ventanas[0].centro[0] + ventanas[0].ancho / 2).toBeCloseTo(288);
  });
});
