import { describe, expect, test } from 'vitest';
import { buildIrisSquaringView } from '../../domain/irisSquaringView.js';
import { irisSquaringLayoutInput } from './IrisSquaringDiagram';
import { irisSquaringLayout, labelBox, VIEW_H, VIEW_W } from './irisSquaringLayout';
import type { Awning } from '../types';

// Huecos de AR2605907 (frente sup., inf., salida izq., der., diagonal 1, 2) y uno escuadrado.
const huecos: Array<[string, number[]]> = [
  ['estrecho 77,5', [77.5, 77.5, 208, 208.1, 222, 221.5]],
  ['estrecho 76,9', [76.9, 78, 208, 208.1, 221.5, 221.5]],
  ['estrecho 78,8', [78.8, 77, 209.3, 208.9, 222, 222.5]],
  ['medio 101,8', [101.8, 101.8, 154, 153.9, 184, 183.5]],
  ['ancho 147,2', [147.2, 148, 153.5, 153.6, 212, 212]],
  ['ancho 148,2', [148.2, 147.9, 153.9, 153.6, 212.5, 212]],
  ['CAD 355', [355, 350, 400, 405, 533.1, 537]]
];
const awningOf = ([frontTop, frontBottom, exitLeft, exitRight, diagonal1, diagonal2]: number[]) => ({
  irisAssumeSquare: false, irisFrontTop: frontTop, irisFrontBottom: frontBottom, irisExitLeft: exitLeft, irisExitRight: exitRight,
  irisDiagonal1: diagonal1, irisDiagonal2: diagonal2, irisGuideType: 'ESTÁNDAR'
}) as unknown as Awning;

const overlaps = (a: ReturnType<typeof labelBox>, b: ReturnType<typeof labelBox>) =>
  a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

function check(awning: Awning, guideCuts?: { left: number; right: number }) {
  const view = buildIrisSquaringView(awning, {});
  const layout = irisSquaringLayout(irisSquaringLayoutInput(awning, view as never, guideCuts));
  const boxes = layout.labels.map((label) => ({ key: label.key, box: labelBox(label), size: label.size }));
  for (const { key, box, size } of boxes) {
    expect(size, key).toBeGreaterThanOrEqual(9);
    expect(box.x1, key).toBeGreaterThanOrEqual(0);
    expect(box.x2, key).toBeLessThanOrEqual(VIEW_W);
    expect(box.y1, key).toBeGreaterThanOrEqual(0);
    expect(box.y2, key).toBeLessThanOrEqual(VIEW_H);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(overlaps(boxes[i].box, boxes[j].box), `${boxes[i].key} pisa ${boxes[j].key}`).toBe(false);
    }
  }
  return layout;
}

describe('dibujo del escuadrado en la tarjeta', () => {
  test.each(huecos)('%s: ningún texto pisa a otro ni se sale', (_, medidas) => {
    check(awningOf(medidas), { left: 195.8, right: 195.9 });
  });

  test('en los estrechos el rótulo del toldo va en vertical, en una línea y a tamaño normal, y las diagonales, cortas', () => {
    const layout = check(awningOf(huecos[0][1]), { left: 195.8, right: 195.9 });
    expect(layout.labels.find((label) => label.key === 'toldo')).toMatchObject({ lines: ['Toldo 75,9 × 208'], rotate: -90, size: 12 });
    expect(layout.labels.find((label) => label.key === 'diagonal-1')?.lines).toEqual(['D1 222']);
  });

  test('en los anchos, las diagonales con el nombre entero', () => {
    const layout = check(awningOf(huecos[4][1]));
    expect(layout.labels.find((label) => label.key === 'diagonal-2')?.lines[0]).toMatch(/^Diagonal 2 /);
  });

  test('la letra es la misma en un hueco estrecho y en uno ancho', () => {
    const narrow = check(awningOf(huecos[0][1]));
    const wide = check(awningOf(huecos[6][1]));
    expect(narrow.labels.find((label) => label.key === 'arriba')?.size).toBe(wide.labels.find((label) => label.key === 'arriba')?.size);
  });

  test('la plantilla, sin medidas, tampoco se pisa', () => {
    check({ irisAssumeSquare: false } as unknown as Awning);
    check({ irisAssumeSquare: true } as unknown as Awning);
  });
});

test('M distingue el frente medido y muestra cortes sin cálculo', () => {
  const layout = check({ ...awningOf(huecos[1][1]), submodel: 'IRIS 110 CON COFRE', device: 'MOTOR' } as Awning);
  const lines = layout.labels.flatMap(label => label.lines);
  expect(lines).toContain('Frente inf. 78 · por diagonales 75,1');
  expect(lines).toContain('hueco 208');
  expect(lines.some(line => line.startsWith('Guía MFI: corte '))).toBe(true);
});
