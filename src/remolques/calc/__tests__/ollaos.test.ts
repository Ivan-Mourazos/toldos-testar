import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS } from "../params.ts";
import { calcOllaos } from "../ollaos.ts";

describe("calcOllaos", () => {
  it("fija primer y último ollao y reparte uniformemente los intermedios", () => {
    const res = calcOllaos(246, 0, 35, DEFAULT_PARAMS);
    expect(res.largo.n).toBe(8);
    expect(res.largo.dist).toBe(34.4);
    expect(res.largo.posiciones).toEqual([2.5, 36.9, 71.4, 105.8, 140.2, 174.6, 209.1, 243.5]);
  });

  it("ambos ejes y acumulado con dist decimal", () => {
    const res = calcOllaos(250, 152, 35, DEFAULT_PARAMS);
    expect(res.largo.n).toBe(8);
    expect(res.largo.dist).toBe(35);
    expect(res.ancho.n).toBe(5);
    expect(res.ancho.dist).toBe(36.8);
    expect(res.ancho.posiciones).toEqual([2.5, 39.3, 76, 112.8, 149.5]);
  });

  it("caso AR2603456: reproduce exactamente el reparto del Excel histórico", () => {
    const res = calcOllaos(161, 141, 35, DEFAULT_PARAMS);
    expect(res.largo.posiciones).toEqual([2.5, 33.7, 64.9, 96.1, 127.3, 158.5]);
    expect(res.ancho.posiciones).toEqual([2.5, 36.5, 70.5, 104.5, 138.5]);
  });

  it("medida 0 o paso 0 devuelve vacío", () => {
    expect(calcOllaos(0, 100, 35, DEFAULT_PARAMS).largo).toEqual({ n: 0, dist: 0, posiciones: [] });
    expect(calcOllaos(100, 100, 0, DEFAULT_PARAMS).largo.posiciones).toEqual([]);
  });

  it("calcula todas las posiciones aunque haya más de 12", () => {
    const res = calcOllaos(1000, 0, 35, DEFAULT_PARAMS);
    expect(res.largo.n).toBe(30);
    expect(res.largo.posiciones).toHaveLength(30);
    expect(res.largo.posiciones.at(-1)).toBe(997.5);
  });

  it("reparte las dos cabezas con su propio paso, también con ancho trasero distinto", () => {
    const res = calcOllaos(1000, 200, 35, DEFAULT_PARAMS, 2.5, 250, 20);
    expect(res.largo.n).toBe(30);
    expect(res.ancho.n).toBe(11);
    expect(res.anchoAtras.n).toBe(14);
    expect(res.ancho.posiciones.at(-1)).toBe(197.5);
    expect(res.anchoAtras.posiciones.at(-1)).toBe(247.5);
  });

  it("AR2605947: primer ollao lejos del borde, distinto en laterales y cabezas, sin ollao de más", () => {
    // Baquetón 201 × 131 (hecho 202 × 132): laterales 20 + 5 × 32 + 20, cabezas 17 + 3 × 32 + 17.
    const a = calcOllaos(202, 132, 32, DEFAULT_PARAMS, 20, undefined, 32, 17);
    expect(a.largo.posiciones).toEqual([20, 52.4, 84.8, 117.2, 149.6, 182]);
    expect(a.ancho.posiciones).toEqual([17, 49.7, 82.3, 115]);
    // Baquetón 171 × 251 (hecho 172 × 252): laterales 15,5 + 5 × 28, cabezas 17 + 7 × 31.
    const b = calcOllaos(172, 252, 28, DEFAULT_PARAMS, 15.5, undefined, 31, 17);
    expect(b.largo.n).toBe(6);
    expect(b.largo.dist).toBe(28.2);
    expect(b.ancho.n).toBe(8);
    expect(b.ancho.dist).toBe(31.1);
    // Baquetón 251 × 131 (hecho 252 × 132): laterales 13,5 + 7 × 32, cabezas 17 + 3 × 32.
    const c = calcOllaos(252, 132, 32, DEFAULT_PARAMS, 13.5, undefined, 32, 17);
    expect(c.largo.n).toBe(8);
    expect(c.largo.posiciones.at(-1)).toBe(238.5);
    expect(c.ancho.posiciones).toEqual([17, 49.7, 82.3, 115]);
  });

  it("primer ollao indicado por planteamiento (ej. 2,7)", () => {
    const res = calcOllaos(161, 0, 35, DEFAULT_PARAMS, 2.7);
    expect(res.largo.posiciones[0]).toBe(2.7);
    expect(res.largo.posiciones.at(-1)).toBe(158.3);
  });
});
