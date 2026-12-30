import { describe, expect, it } from 'vitest';
import { sinRectasRepetidas } from './rayasRepetidas.js';

const raya = (x1, y1, x2, y2, capa = 'CORTE') => ({ capa, x1, y1, x2, y2 });

describe('sinRectasRepetidas', () => {
  it('quita las copias y junta las que se pisan, también con milésimas de diferencia', () => {
    expect(sinRectasRepetidas([raya(0, 0, 100, 0), raya(100, 0, 0, 0)])).toHaveLength(1);
    expect(sinRectasRepetidas([raya(0, 0, 100, 0), raya(50, 0.015, 180, 0.015)])).toEqual([{ ...raya(0, 0, 180, 0), y2: 0.015 }]);
  });

  it('deja las que solo se tocan por la punta, las de otra capa y las paralelas', () => {
    const rayas = [raya(0, 0, 100, 0), raya(100, 0, 200, 0), raya(0, 0, 100, 0, 'MARCA'), raya(0, 0.05, 100, 0.05), raya(100, 0, 100, 50)];
    expect(sinRectasRepetidas(rayas)).toEqual(rayas);
  });

  it('al alargarse una raya vuelve a mirar las que ya había dejado atrás', () => {
    // La tercera une las dos primeras: queda una sola, en el sitio de la primera.
    expect(sinRectasRepetidas([raya(0, 0, 100, 0), raya(150, 0, 300, 0), raya(0, 9, 5, 9), raya(80, 0, 200, 0)]))
      .toEqual([raya(0, 0, 300, 0), raya(0, 9, 5, 9)]);
  });
});
