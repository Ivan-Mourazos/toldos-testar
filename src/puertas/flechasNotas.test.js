import { describe, expect, it } from 'vitest';
import { guiasDeNotas } from './flechasNotas.js';

// En metros: una nota de 8 cm de alto centrada en (1, 1), de unos 60 cm de largo.
const nota = (y = 1) => ({ capa: 'texto', valor: 'CERRAR E.T', x: 1, y, h: 0.08, centrado: true, giro: 0 });
const flecha = (texto, linea) => {
  const plano = { textos: [texto], lineas: [{ capa: 'texto', ...linea }], sombreados: [] };
  const guias = guiasDeNotas(plano, [[texto]]);
  guias.ajustar(); guias.flechas();
  const [punta] = plano.sombreados[0].puntos;
  return { linea: plano.lineas[0], punta, plano };
};

describe('flechas de las notas de Portanova', () => {
  it('la línea sale del borde del texto y acaba en punta en lo que señala', () => {
    const { linea, punta } = flecha(nota(), { x1: 0.8, y1: 1, x2: 0.2, y2: 1.5 });
    expect(punta[0]).toBeCloseTo(0.2, 6);
    expect(punta[1]).toBeCloseTo(1.5, 6);
    expect(linea.y1).toBeGreaterThan(1.04);
    expect(linea.x1).toBeLessThan(0.8);
  });

  it('va con su nota aunque la nota se haya movido', () => {
    const texto = nota(), plano = { textos: [texto], lineas: [{ capa: 'texto', x1: 1, y1: 1, x2: 1, y2: 2 }], sombreados: [] };
    const guias = guiasDeNotas(plano, [[texto]]);
    guias.ajustar(); texto.y += 0.3; guias.ajustar();
    expect(plano.lineas[0].y1).toBeCloseTo(1.3 + 0.04 + 0.02, 6);
  });

  it('muy pegada a lo que señala, entra recta en ello en vez de ir de lado (AR2605036)', () => {
    for (const [y2, sentido] of [[1.05, 1], [0.95, -1]]) {
      const { linea, punta } = flecha(nota(), { x1: 0.8, y1: 1 + sentido * 0.06, x2: 0.9, y2 });
      expect(punta[0]).toBeCloseTo(0.9, 6);
      expect(linea.x1).toBeCloseTo(0.9, 6);
      expect((punta[1] - linea.y1) * sentido).toBeCloseTo(0.09, 6);
    }
  });
});
