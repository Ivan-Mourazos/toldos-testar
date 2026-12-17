import { describe, expect, test } from 'vitest';
import { calculateFabricMl, calculateFabricUsage, calculateFabricUsageBothWays, countFabricPanels } from './fabricMath.js';

describe('cálculo común de paños de tela', () => {
  test.each([
    [326, 120, 3],
    [417, 120, 4],
    [585, 120, 6],
    [637, 120, 6]
  ])('%s cm en rollo de %s cm necesita %s paños', (width, rollWidth, expected) => {
    expect(countFabricPanels(width, rollWidth)).toBe(expected);
  });

  test('AR2603315: 585 x 295 con seis paños son 17,7 ml', () => {
    expect(calculateFabricMl({ width: 585, drop: 295, units: 1, rollWidth: 120 })).toBe(17.7);
  });

  test('permite ajustar costura y margen base desde parámetros', () => {
    expect(countFabricPanels(585, 120, { seamAllowanceCm: 0, seamBaseCm: 0 })).toBe(5);
    expect(countFabricPanels(585, 120, { seamAllowanceCm: 2.5, seamBaseCm: 6.5 })).toBe(6);
  });
});

describe('caso real AR2600000', () => {
  test('550 y 548,5 tienen distinto ancho pero el mismo consumo al requerir cinco paños', () => {
    expect(calculateFabricUsage({ width: 537, drop: 270, units: 1, rollWidth: 120 })).toEqual({ panels: 5, ml: 13.5 });
    expect(calculateFabricUsage({ width: 535.5, drop: 270, units: 1, rollWidth: 120 })).toEqual({ panels: 5, ml: 13.5 });
  });
});

// Criterio confirmado por Iván el 14/09/2026 y contrastado con los 567 trabajos
// de tela de 2026: corrige AR2602302-2 y no altera ningún otro histórico.
describe('piezas estrechas anidadas en el ancho del rollo', () => {
  test('AR2602302-2: tres enrollables de 60 cm caben de dos en dos y son 7,5 ml', () => {
    expect(calculateFabricUsage({ width: 60, drop: 375, units: 3, rollWidth: 120 }))
      .toEqual({ panels: 1, ml: 7.5 });
  });

  test.each([
    [40, 5, 2],
    [60, 2, 1],
    [60, 3, 2],
    [60, 4, 2],
    [61, 2, 2]
  ])('%s cm de frente, %s unidades: %s pasadas de rollo', (width, units, rows) => {
    expect(calculateFabricUsage({ width, drop: 100, units, rollWidth: 120 }).ml).toBe(rows);
  });

  test('una pieza que ocupa más de medio rollo sigue gastando una pasada por unidad', () => {
    expect(calculateFabricUsage({ width: 100, drop: 200, units: 3, rollWidth: 120 }).ml).toBe(6);
  });

  test('el anidado no altera las piezas que necesitan varios paños', () => {
    expect(calculateFabricUsage({ width: 585, drop: 295, units: 2, rollWidth: 120 }).ml).toBe(35.4);
  });
});

// Ángel (17/12/2026): se comprueba si la tela entra en el otro sentido, con la caída a lo
// ancho del rollo y el frente a lo largo, y se coge la que gasta menos.
describe('tela girada', () => {
  const base = { seamAllowanceCm: 2.5, seamBaseCm: 6.5 };

  // AR2605851 (Ángel): la caída suma 200,04 y en la hoja pone 200; se corta a la décima,
  // así que cabe en el rollo de 200 y se gasta el frente.
  test('la caída se compara con el rollo a la décima, como se corta', () => {
    const usage = calculateFabricUsageBothWays({ ...base, width: 141, drop: 200.0371, units: 1, rollWidth: 200 });
    expect(usage).toEqual({ panels: 1, ml: 1.41, rotated: true });
    expect(calculateFabricUsageBothWays({ ...base, width: 141, drop: 200.1, units: 1, rollWidth: 200 }).rotated).toBe(false);
  });

  test('si la caída cabe en el rollo y gasta menos, va girada: los ML son el frente, lo que se gasta de largo', () => {
    const usage = calculateFabricUsageBothWays({ ...base, width: 288, drop: 181.8, units: 1, rollWidth: 200 });
    expect(usage).toEqual({ panels: 1, ml: 2.88, rotated: true });
  });

  test('si la caída no cabe a lo ancho del rollo, va derecha', () => {
    const usage = calculateFabricUsageBothWays({ ...base, width: 288, drop: 276, units: 1, rollWidth: 200 });
    expect(usage).toEqual({ ...calculateFabricUsage({ ...base, width: 288, drop: 276, units: 1, rollWidth: 200 }), rotated: false });
  });

  test('si girada gasta igual, va derecha', () => {
    const usage = calculateFabricUsageBothWays({ ...base, width: 100, drop: 100, units: 1, rollWidth: 120 });
    // Derecha 1 ML; girada también 1: empate, va derecha.
    expect(usage).toEqual({ panels: 1, ml: 1, rotated: false });
  });

  test('girada, las unidades que caben a lo ancho del rollo van juntas', () => {
    const usage = calculateFabricUsageBothWays({ ...base, width: 288, drop: 60, units: 3, rollWidth: 200 });
    // Derecha: 2 paños × 0,6 × 3 = 3,6. Girada: las 3 a lo ancho, una pasada de 2,88.
    expect(usage).toEqual({ panels: 1, ml: 2.88, rotated: true });
  });
});
