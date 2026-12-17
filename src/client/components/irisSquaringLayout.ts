/**
 * Maqueta del dibujo del escuadrado del Iris en la tarjeta. Se dibuja en una caja fija de píxeles
 * (no en centímetros) para que la letra se lea igual en un hueco de 77 × 208 que en uno de 400 × 250:
 * antes la letra escalaba con el hueco y en los estrechos salía de 6 px y montada (AR2605907).
 */
export type Point = { x: number; y: number };
export type Corners = { topLeft: Point; topRight: Point; bottomLeft: Point; bottomRight: Point };
export type Label = {
  key: string;
  lines: string[];
  x: number;
  y: number;
  size: number;
  anchor: 'start' | 'middle' | 'end';
  /** Girado: -90 a la izquierda (se lee de abajo arriba), 90 a la derecha. */
  rotate?: -90 | 90;
  tone: 'normal' | 'suave' | 'toldo' | 'ok' | 'warn' | 'error';
  bold?: boolean;
};
export type Layout = {
  width: number;
  height: number;
  at: (point: Point) => Point;
  dims: Array<{ x: number; y1: number; y2: number }>;
  labels: Label[];
};

export const VIEW_W = 480;
const MARGIN_X = 78;
const TOP = 34;
const AREA_H = 190;
const BOTTOM = 46;
/** Fila de la leyenda, debajo del frente inferior. */
export const LEGEND_H = 20;
export const VIEW_H = TOP + AREA_H + BOTTOM + LEGEND_H;
const FONT = 12;

/** Ancho aproximado de un texto: basta para repartir sitio, no para medir al píxel. */
export function textWidth(text: string, size: number, bold = false) {
  return text.length * size * (bold ? 0.6 : 0.56);
}

/** Letra que hace caber `text` en `room` píxeles, sin bajar de 9. */
function fitSize(texts: string[], room: number, size = FONT) {
  const longest = Math.max(...texts.map((text) => textWidth(text, size)));
  return longest <= room ? size : Math.max(9, Math.floor((size * room) / longest * 10) / 10);
}

export type LayoutInput = {
  corners: Corners;
  toldo?: { left: number; right: number; drop: number; text: string };
  top: string;
  bottom?: string;
  left: string[];
  right?: string[];
  diagonals?: { one: string; two: string; oneShort: string; twoShort: string };
  slack?: { left?: { text: string; tone: Label['tone'] }; right?: { text: string; tone: Label['tone'] } };
};

export function irisSquaringLayout(input: LayoutInput): Layout {
  const { topLeft, topRight, bottomLeft, bottomRight } = input.corners;
  const minX = Math.min(0, bottomLeft.x);
  const maxX = Math.max(topRight.x, bottomRight.x);
  const maxY = Math.max(bottomLeft.y, bottomRight.y);
  const areaW = VIEW_W - MARGIN_X * 2;
  const scale = Math.min(areaW / (maxX - minX), AREA_H / maxY);
  const offsetX = MARGIN_X + (areaW - (maxX - minX) * scale) / 2 - minX * scale;
  const at = ({ x, y }: Point) => ({ x: offsetX + x * scale, y: TOP + y * scale });
  const tl = at(topLeft), tr = at(topRight), bl = at(bottomLeft), br = at(bottomRight);
  const labels: Label[] = [];

  // Cota de cada guía por fuera del hueco y, más fuera, sus textos girados (una línea por dato).
  const dimLeft = Math.min(tl.x, bl.x) - 12;
  const dimRight = Math.max(tr.x, br.x) + 12;
  const dims = [{ x: dimLeft, y1: tl.y, y2: bl.y }];
  const sideLabel = (key: string, lines: string[], x: number, y1: number, y2: number, rotate: -90 | 90) => {
    const size = fitSize(lines, y2 - y1 - 4);
    lines.forEach((line, index) => {
      const offset = 6 + index * (size + 3);
      labels.push({
        key: `${key}-${index}`, lines: [line], size, anchor: 'middle', rotate,
        x: rotate === -90 ? x - offset : x + offset, y: (y1 + y2) / 2,
        tone: index === 0 ? 'normal' : 'suave', bold: index === 0
      });
    });
  };
  sideLabel('izquierda', input.left, dimLeft, tl.y, bl.y, -90);
  if (input.right) {
    dims.push({ x: dimRight, y1: tr.y, y2: br.y });
    sideLabel('derecha', input.right, dimRight, tr.y, br.y, 90);
  }

  labels.push({ key: 'arriba', lines: [input.top], x: (tl.x + tr.x) / 2, y: tl.y - 10, size: FONT, anchor: 'middle', tone: 'normal', bold: true });
  const lowest = Math.max(bl.y, br.y);
  if (input.slack?.left) labels.push({ key: 'desfase-izquierda', lines: [input.slack.left.text], x: bl.x + 4, y: lowest + 15, size: FONT - 1, anchor: 'end', tone: input.slack.left.tone, bold: true });
  if (input.slack?.right) labels.push({ key: 'desfase-derecha', lines: [input.slack.right.text], x: br.x - 4, y: lowest + 15, size: FONT - 1, anchor: 'start', tone: input.slack.right.tone, bold: true });
  if (input.bottom) labels.push({ key: 'abajo', lines: [input.bottom], x: (bl.x + br.x) / 2, y: lowest + (input.slack?.left || input.slack?.right ? 33 : 17), size: FONT, anchor: 'middle', tone: 'normal', bold: true });

  // Rótulo del toldo en el centro del rectángulo amarillo: en una línea si cabe; si no, en dos.
  const panel = input.toldo && { left: at({ x: input.toldo.left, y: 0 }).x, right: at({ x: input.toldo.right, y: 0 }).x, bottom: at({ x: 0, y: input.toldo.drop }).y };
  const innerLeft = Math.max(tl.x, bl.x);
  const innerRight = Math.min(tr.x, br.x);
  const innerW = innerRight - innerLeft;
  const innerH = Math.min(bl.y, br.y) - tl.y;
  let toldoTop = tl.y + innerH / 2;
  if (input.toldo && panel) {
    const oneLine = textWidth(input.toldo.text, FONT, true) <= Math.max(panel.right - panel.left, innerW) - 8;
    // Toldo estrecho y alto (AR2605907, 77 × 208): en vertical y en una línea, a tamaño normal; en
    // dos líneas salía partido y con letra pequeña. Va por debajo de las cotas de las diagonales.
    const panelH = panel.bottom - tl.y;
    const length = textWidth(input.toldo.text, FONT, true);
    if (!oneLine && length <= panelH * 0.62) {
      const center = tl.y + panelH * 0.62;
      toldoTop = center - length / 2;
      labels.push({ key: 'toldo', lines: [input.toldo.text], x: (panel.left + panel.right) / 2 + FONT * 0.4, y: center, size: FONT, anchor: 'middle', rotate: -90, tone: 'toldo', bold: true });
    }
  }
  if (input.toldo && panel && !labels.some((label) => label.key === 'toldo')) {
    const [word, ...rest] = input.toldo.text.split(' ');
    const measures = rest.join(' ');
    const room = Math.max(panel.right - panel.left, innerW) - 8;
    const oneLine = textWidth(input.toldo.text, FONT, true) <= room;
    const lines = oneLine ? [input.toldo.text] : [word, measures];
    const size = oneLine ? FONT : fitSize(lines, room);
    const middle = tl.y + (panel.bottom - tl.y) * (oneLine ? 0.5 : 0.6);
    toldoTop = middle - (lines.length * (size + 3)) / 2;
    labels.push({ key: 'toldo', lines, x: (panel.left + panel.right) / 2, y: toldoTop + size, size, anchor: 'middle', tone: 'toldo', bold: true });
  }

  // Diagonales: cada cota cerca de su extremo de arriba. Si no caben las dos a la vez, en dos filas
  // y con el nombre corto (D1, D2), la 2 a la izquierda y la 1 a la derecha, como sus líneas.
  if (input.diagonals) {
    const { one: oneFull, two: twoFull } = input.diagonals;
    const sameRow = textWidth(twoFull, FONT - 1) + textWidth(oneFull, FONT - 1) + 24 <= innerW;
    const full = sameRow || Math.max(textWidth(twoFull, FONT - 1), textWidth(oneFull, FONT - 1)) + 8 <= innerW;
    const two = full ? twoFull : input.diagonals.twoShort;
    const one = full ? oneFull : input.diagonals.oneShort;
    const size = full ? FONT - 1 : fitSize([two, one], innerW - 6, FONT - 1);
    const rowOne = tl.y + Math.max(size + 6, innerH * 0.14);
    const rowTwo = sameRow ? rowOne : Math.min(rowOne + size + 8, toldoTop - 4);
    labels.push({ key: 'diagonal-2', lines: [two], x: innerLeft + 4, y: rowOne, size, anchor: 'start', tone: 'suave' });
    labels.push({ key: 'diagonal-1', lines: [one], x: innerRight - 4, y: rowTwo, size, anchor: 'end', tone: 'suave' });
  }

  return { width: VIEW_W, height: VIEW_H, at, dims, labels };
}

/** Caja aproximada de un rótulo, para las pruebas de solapes. */
export function labelBox(label: Label) {
  const width = Math.max(...label.lines.map((line) => textWidth(line, label.size, label.bold)));
  const height = label.lines.length * (label.size + 3);
  const left = label.anchor === 'start' ? 0 : label.anchor === 'middle' ? -width / 2 : -width;
  if (label.rotate === -90) return { x1: label.x - label.size, x2: label.x, y1: label.y - width / 2, y2: label.y + width / 2 };
  if (label.rotate === 90) return { x1: label.x, x2: label.x + label.size, y1: label.y - width / 2, y2: label.y + width / 2 };
  return { x1: label.x + left, x2: label.x + left + width, y1: label.y - label.size, y2: label.y - label.size + height };
}
