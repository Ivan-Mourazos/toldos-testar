import { roundQuantity } from './math.js';
import { chooseFabricOrientation, countFabricRows } from './fabricMath.js';

/**
 * Fórmula fija que usa ESTR.01-04!Q28 para enviar lona a RPS.
 * Es deliberadamente distinta del cálculo de paños mostrado en TELA: el libro
 * antiguo ya separaba el planteamiento visible de la cantidad reservada.
 */
export function countLegacyRpsFabricPanels(width, rollWidth, {
  seamAllowanceCm = 2.2,
  seamBaseCm = 7
} = {}) {
  const safeWidth = Math.max(0, Number(width) || 0);
  if (safeWidth === 0) return 0;
  const safeRollWidth = Math.max(1, Number(rollWidth) || 120);
  const seam = nonNegative(seamAllowanceCm, 2.2);
  const base = nonNegative(seamBaseCm, 7);
  const preparedWidth = safeWidth + base;
  const seamCount = Math.floor((preparedWidth / safeRollWidth) + 1e-9);
  const adjustedWidth = preparedWidth + seamCount * seam;
  return Math.ceil((adjustedWidth / safeRollWidth) - 1e-9);
}

export function calculateLegacyRpsFabricUsage({
  width,
  drop,
  units,
  rollWidth,
  seamAllowanceCm,
  seamBaseCm,
  allowRotation = true
}) {
  const panels = countLegacyRpsFabricPanels(width, rollWidth, { seamAllowanceCm, seamBaseCm });
  // El anidado de piezas estrechas también vale aquí: esta es la cantidad que se
  // pide de verdad, no solo la que se muestra en el planteamiento.
  const rows = countFabricRows(width, units, rollWidth);
  const straight = {
    panels,
    ml: roundQuantity(rows * (Number(drop) || 0) * panels / 100)
  };
  if (!allowRotation) return straight;
  const usage = chooseFabricOrientation(straight, { width, drop, units, rollWidth });
  return { panels: usage.panels, ml: usage.ml };
}

function nonNegative(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}
