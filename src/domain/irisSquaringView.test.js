import { describe, expect, test } from 'vitest';
import { buildIrisSquaringView } from './irisSquaringView.js';

// CAD de referencia de Oficina Técnica (EJEMPLO.dwg).
const cad = {
  irisAssumeSquare: false, irisFrontTop: 355, irisFrontBottom: 350, irisExitLeft: 400, irisExitRight: 405,
  irisDiagonal1: 533.1, irisDiagonal2: 537, irisGuideType: 'ESTÁNDAR'
};

describe('dibujo del escuadrado del Iris', () => {
  test('sin las seis medidas no hay dibujo', () => {
    expect(buildIrisSquaringView({ irisAssumeSquare: false, irisFrontTop: 300, irisExitLeft: 250 })).toBeNull();
  });

  test('el CAD de referencia: toldo de frente menor y caída menor, cada guía por su altura', () => {
    const view = buildIrisSquaringView(cad);
    expect(view.toldo).toMatchObject({ width: 350.1, drop: 400 });
    expect(view.guides).toMatchObject({ left: 400, right: 405 });
    expect(view.slack).toMatchObject({ left: 2.6, right: 2.4 });
    expect(view.frontBottomFromDiagonals).toBeCloseTo(350, 0);
  });

  test('las esquinas reales: la de abajo a la izquierda entra 2,58 cm y la de abajo a la derecha, 2,37', () => {
    const { corners } = buildIrisSquaringView(cad);
    expect(corners.topLeft).toEqual({ x: 0, y: 0 });
    expect(corners.topRight).toEqual({ x: 355, y: 0 });
    expect(corners.bottomLeft.x).toBeCloseTo(2.58, 1);
    expect(corners.bottomLeft.y).toBeCloseTo(400, 1);
    expect(corners.bottomRight.x).toBeCloseTo(352.63, 1);
    expect(corners.bottomRight.y).toBeCloseTo(405, 1);
  });

  test('el dibujo exagera los desfases para que se vean, y dice cuánto', () => {
    const view = buildIrisSquaringView(cad);
    expect(view.exaggeration).toBeGreaterThan(1);
    const drawn = view.drawCorners;
    expect(drawn.bottomLeft.x).toBeCloseTo(2.58 * view.exaggeration, 0);
  });

  test('comprobaciones: el CAD pasa de 2,5 cm por guía, que es lo que absorbe la compensadora', () => {
    const { checks } = buildIrisSquaringView(cad);
    expect(checks.find((c) => c.id === 'cuadran')).toMatchObject({ level: 'ok' });
    expect(checks.find((c) => c.id === 'escuadra')).toMatchObject({ level: 'error' });
  });

  test('medidas que no cuadran: lo dice con el frente inferior que darían', () => {
    const view = buildIrisSquaringView({ ...cad, irisFrontBottom: 330 });
    const check = view.checks.find((c) => c.id === 'cuadran');
    expect(check.level).toBe('error');
    expect(view.frontBottomFromDiagonals).toBeCloseTo(350, 0);
  });

  test('un hueco escuadrado no tiene desfases ni avisos', () => {
    const view = buildIrisSquaringView({ irisAssumeSquare: true, irisFrontTop: 253.5, irisExitLeft: 220 });
    expect(view.slack).toEqual({ left: 0, right: 0 });
    expect(view.toldo).toMatchObject({ width: 253.5, drop: 220 });
    expect(view.checks.every((c) => c.level === 'ok')).toBe(true);
  });

  // AR2605907: huecos de unos 147 × 153 con diagonales medidas a medio centímetro.
  const toldoF = {
    irisAssumeSquare: false, irisFrontTop: 147.2, irisFrontBottom: 148, irisExitLeft: 153.5, irisExitRight: 153.6,
    irisDiagonal1: 212, irisDiagonal2: 212, irisGuideType: 'ESTÁNDAR'
  };

  test('sin cuadrar solo se muestra un error', () => {
    const view = buildIrisSquaringView({ ...toldoF, irisFrontBottom: 148.5 });
    expect(view.checks).toEqual([{ id: 'cuadran', level: 'error', text: 'Sin cuadrar las medidas no se puede confirmar la guía compensadora.' }]);
  });

  test.each([
    ['AA', 146.2, 146.7, 153.1, 153.6, 211.5, 211, 'error'],
    ['AC', 146, 147.6, 153.6, 153.8, 212.2, 211.2, 'error'],
    ['Z', 78.8, 77, 209.3, 208.9, 222, 222.5, 'error']
  ])('%s compara a décimas y tiene en cuenta ambos frentes', (_, irisFrontTop, irisFrontBottom, irisExitLeft, irisExitRight, irisDiagonal1, irisDiagonal2, level) => {
    const view = buildIrisSquaringView({ ...toldoF, irisFrontTop, irisFrontBottom, irisExitLeft, irisExitRight, irisDiagonal1, irisDiagonal2 });
    expect(view.exaggeration).toBeLessThanOrEqual(8);
    expect(view.checks.at(-1).level).toBe(level);
  });

  test('si cuadran, la diferencia entre frentes también puede pedir compensadora', () => {
    const view = buildIrisSquaringView({ ...toldoF, irisFrontBottom: 145.4 });
    expect(view.checks.at(-1)).toMatchObject({ level: 'warn', text: expect.stringContaining('1,8 cm de diferencia entre frentes') });
  });

  test('la compensadora se dice primero: si hace falta, si la absorbe o si ni con ella', () => {
    const escuadra = (awning) => buildIrisSquaringView(awning).checks.find((c) => c.id === 'escuadra');
    // 1,6 cm a la derecha sin compensadora: hace falta.
    const needed = escuadra({ ...cad, irisFrontTop: 77.5, irisFrontBottom: 76, irisExitLeft: 208, irisExitRight: 208.1, irisDiagonal1: 222, irisDiagonal2: 221.5 });
    expect(needed.level).toBe('warn');
    expect(needed.text).toMatch(/^Hace falta guía compensadora: /);
    expect(needed.text).toContain('«Compensadora»');
    expect(needed.side).toBe('right');
    const absorbed = escuadra({ ...cad, irisFrontTop: 77.5, irisFrontBottom: 76, irisExitLeft: 208, irisExitRight: 208.1, irisDiagonal1: 222, irisDiagonal2: 221.5, irisGuideType: 'COMPENSADORA' });
    expect(absorbed).toMatchObject({ level: 'ok' });
    expect(absorbed.text).toMatch(/^La guía compensadora lo absorbe: /);
    expect(escuadra(cad).text).toMatch(/^Ni la guía compensadora lo absorbe: /);
    const none = escuadra({ irisAssumeSquare: true, irisFrontTop: 253.5, irisExitLeft: 220 });
    expect(none.text).toMatch(/^No hace falta guía compensadora/);
  });
});
