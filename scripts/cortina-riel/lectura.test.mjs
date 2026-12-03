import { describe, expect, it } from 'vitest';
import { dimensiones, tramos, leerAcabados, escalaCotas } from './lectura.mjs';
import { medirCaja } from './planos.mjs';

describe('lectura del estudio de cortinas', () => {
  it('conserva unidades mixtas y dos caídas', () => {
    expect(dimensiones('LONA 11 MT DE LARGO X 120 CM ALTO')).toEqual([{ ancho: 1100, caida: 120 }]);
    expect(dimensiones('MEDIDAS 710 X 280/149 CM')).toEqual([{ ancho: 710, caida: 280, otraCaida: 149 }]);
    expect(dimensiones('MEDIDAS 696,8/696,5 CM X 230 CM')).toEqual([{ ancho: 696.8, otroAncho: 696.5, caida: 230 }]);
  });

  it('separa paños de confección y tramos de riel', () => {
    expect(tramos('EN DOS TRAMOS DE 135 CM X 300 CM, CON RIEL EN TRES PARTES')).toBe(2);
    expect(tramos('RIEL DE 700 CM, DIVIDIDO EN TRES PARTES')).toBeUndefined();
  });

  it('lee acabados combinados con sus medidas', () => {
    const { bastilla, fijaciones } = leerAcabados('B.D. + 7 OLLAOS N14 LP CADA 50 CM +/-');
    expect(bastilla).toEqual({ tipo: 'doble' });
    expect(fijaciones[0]).toMatchObject({ tipo: 'ollaos', cantidad: 7, modelo: 'N14 LP', paso: 50 });
    expect(leerAcabados('NO LLEVA OLLAOS').fijaciones).toEqual([]);
  });

  it('comprueba la escala con cotas y rechaza escalas mezcladas', () => {
    const cota = (medida, x) => ({ medida, p1: [0, 0], p2: [x, 0] });
    expect(escalaCotas([cota(140, 1.4), cota(297, 2.97)]).factor).toBe(100);
    expect(escalaCotas([cota(140, 140), cota(297, 2.97)])).toBeUndefined();
  });

  it('incluye las esquinas cuando los ollaos forman una fila en el mismo borde', () => {
    const b = { x0: 0, x1: 140, y0: 0, y1: 297, etiquetas: [], ruedas: [] };
    const circulos = [2.5, 51.17, 99.83, 148.5, 197.17, 245.83, 294.5].map(y => ({ x: 2.5, y }));
    expect(medirCaja(b, { circulos }).ollaos.izquierda).toMatchObject({
      cantidad: 7, desde: 2.5, hasta: 294.5, distanciaAlBorde: [2.5],
    });
  });
});
