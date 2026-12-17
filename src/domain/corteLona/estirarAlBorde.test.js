import { describe, expect, it } from 'vitest';
import { estirarAlBorde } from './estirarAlBorde.js';

const raya = (x1, y1, x2, y2, capa = 'DISCO1') => ({ capa, x1, y1, x2, y2 });

describe('estirar al borde del rollo (Iván, 02/12/2026)', () => {
  it('AR2605639: el saco de stock que llega a 299,25 se estira a 300 y pierde la raya de arriba, como la de abajo', () => {
    const e = { lineas: [raya(0, 2242.5, 1300, 2242.5), raya(0, 2242.5, 0, 2992.5), raya(1300, 2242.5, 1300, 2992.5), raya(0, 2992.5, 1300, 2992.5)] };
    expect(estirarAlBorde(e, 3000)).toBe(3);
    expect(e.lineas).toEqual([raya(0, 2242.5, 1300, 2242.5), raya(0, 2242.5, 0, 3000), raya(1300, 2242.5, 1300, 3000)]);
  });

  it('a 1 cm o más no se toca; el rotulador tampoco', () => {
    const e = { lineas: [raya(0, 2990, 100, 2990), raya(0, 2995, 100, 2995, 'ROTULADOR')] };
    expect(estirarAlBorde(e, 3000)).toBe(0);
    expect(e.lineas).toHaveLength(2);
  });

  it('cerca del borde de abajo, igual', () => {
    const e = { lineas: [raya(0, 4, 100, 4), raya(100, 4, 100, 800)] };
    estirarAlBorde(e, 3000);
    expect(e.lineas).toEqual([raya(100, 0, 100, 800)]);
  });

  it('la raya estirada nunca se queda en el orillo, aunque una pieza de restos lleve raya en y = 0 (Iván, 17/12/2026)', () => {
    // La raya de abajo de una pieza de restos, separada medio centímetro de sus lados, no cuenta como orillo cortado.
    const e = { lineas: [raya(5005, 0, 5995, 0), raya(600, 4, 900, 4), raya(600, 4, 600, 800)] };
    estirarAlBorde(e, 3000);
    expect(e.lineas).toEqual([raya(5005, 0, 5995, 0), raya(600, 0, 600, 800)]);
  });
});
