import { irisGuideCuts, squareIrisOpening } from './irisGeometry.js';
import { getIrisDiscounts, irisGuideFixingForPlacement, normalizeIrisGuideType, normalizeIrisParameters } from './irisParameters.js';
import { formatNumber } from './math.js';

/**
 * Lo que necesita el dibujo del escuadrado del Iris en la tarjeta (Iván, 08/10/2026): el hueco
 * tal como se ha medido, el rectángulo del toldo, la altura de cada guía, el desfase de cada
 * esquina de abajo y las comprobaciones. Sale del mismo escuadrado que el cálculo
 * (irisGeometry.js), así que el dibujo no puede decir otra cosa que la reserva.
 *
 * Coordenadas en cm, con la esquina superior izquierda del hueco en (0, 0) y la y hacia abajo.
 * Los desfases son de centímetros en huecos de metros: `drawCorners` los exagera
 * `exaggeration` veces para que se vean; las cotas dicen siempre la medida real.
 *
 * @returns {null | object} null mientras falten medidas o no formen un hueco.
 */
export function buildIrisSquaringView(awning = {}, parameters = {}) {
  const params = normalizeIrisParameters(parameters);
  const assumeSquare = awning.irisAssumeSquare === true;
  const opening = squareIrisOpening({
    frontTop: awning.irisFrontTop,
    frontBottom: awning.irisFrontBottom,
    exitLeft: awning.irisExitLeft,
    exitRight: awning.irisExitRight,
    diagonal1: awning.irisDiagonal1,
    diagonal2: awning.irisDiagonal2,
    assumeSquare
  });
  if (!opening.valid) return null;

  const front = opening.frontTop;
  // Un desplazamiento negativo es una esquina de abajo que entra hacia el hueco.
  const corners = {
    topLeft: { x: 0, y: 0 },
    topRight: { x: front, y: 0 },
    bottomLeft: { x: -opening.displacementLeft, y: opening.heightLeft },
    bottomRight: { x: front + opening.displacementRight, y: opening.heightRight }
  };
  const left = Math.max(0, corners.bottomLeft.x);
  const right = Math.min(front, corners.bottomRight.x);
  const slackLeft = Math.abs(opening.displacementLeft);
  const slackRight = Math.abs(opening.displacementRight);
  const maxSlack = Math.max(slackLeft, slackRight, Math.abs(opening.heightLeft - opening.heightRight));
  // Que el mayor desfase ocupe en el dibujo alrededor del 12 % del frente, sin pasar de ×8.
  const exaggeration = maxSlack > 0.05 ? Math.max(1, Math.min(8, Math.round((front * 0.12) / maxSlack))) : 1;
  const baseDrop = Math.min(opening.heightLeft, opening.heightRight);
  const drawPoint = ({ x, y }) => ({
    x: x < front / 2 ? x * exaggeration : front - (front - x) * exaggeration,
    y: y === 0 ? 0 : baseDrop + (y - baseDrop) * exaggeration
  });
  const drawCorners = Object.fromEntries(Object.entries(corners).map(([key, point]) => [key, drawPoint(point)]));

  const guideType = normalizeIrisGuideType(awning.irisGuideType);
  const cuts = getIrisDiscounts(params, { submodel: awning.submodel, guideType, device: awning.device, windBlock: awning.irisWindBlock === true });
  const evaluation = evaluateIrisOpening(opening, guideType, params);
  const view = {
    guideCuts: irisGuideCuts(opening, cuts || {}, irisGuideFixingForPlacement(awning.placement)),
    showDiagonalFront: evaluation.mismatch >= 0.5,
    assumeSquare,
    exaggeration,
    corners,
    drawCorners,
    drawToldo: {
      left: Math.max(0, drawCorners.bottomLeft.x),
      right: Math.min(front, drawCorners.bottomRight.x),
      drop: Math.min(drawCorners.bottomLeft.y, drawCorners.bottomRight.y)
    },
    measures: {
      frontTop: front,
      frontBottom: opening.frontBottom,
      exitLeft: Number(awning.irisExitLeft) || 0,
      exitRight: assumeSquare ? Number(awning.irisExitLeft) || 0 : Number(awning.irisExitRight) || 0,
      diagonal1: assumeSquare ? round1(Math.hypot(front, Number(awning.irisExitLeft) || 0)) : Number(awning.irisDiagonal1) || 0,
      diagonal2: assumeSquare ? round1(Math.hypot(front, Number(awning.irisExitLeft) || 0)) : Number(awning.irisDiagonal2) || 0
    },
    toldo: { left: round1(left), width: round1(right - left), drop: round1(baseDrop) },
    guides: { left: round1(opening.heightLeft), right: round1(opening.heightRight) },
    slack: evaluation.slack,
    frontBottomFromDiagonals: opening.frontBottomFromDiagonals
  };
  view.checks = buildChecks(evaluation, assumeSquare);
  return view;
}

// La diferencia entre frentes puede pedir compensadora. Su capacidad se comprueba por guía.
export function evaluateIrisOpening(opening, guideType, params) {
  const slack = { left: round1(opening.slackLeft), right: round1(opening.slackRight) };
  const mismatch = Math.abs(opening.frontBottomFromDiagonals - opening.frontBottom);
  const frontDifference = round1(Math.abs(opening.frontTop - opening.frontBottom));
  const squared = opening.valid && round1(mismatch) <= params.squaringToleranceCm;
  const base = { slack, frontDifference, squared, mismatch };
  if (!squared) {
    return { ...base, state: 'unknown', level: 'error', text: 'Sin cuadrar las medidas no se puede confirmar la guía compensadora.' };
  }
  const maxSlack = Math.max(slack.left, slack.right);
  const selected = guideType === 'COMPENSADORA';
  const detail = `desfase de ${formatNumber(slack.left)} cm a la izquierda y ${formatNumber(slack.right)} cm a la derecha`;
  if (maxSlack > params.compensatorMaxCm) {
    return { ...base, state: 'over', level: 'error', text: `Ni la guía compensadora lo absorbe: ${formatNumber(maxSlack)} cm fuera de escuadra. El máximo por guía es ${formatNumber(params.compensatorMaxCm)} cm. Revisa las medidas con comercial.` };
  }
  if (selected && maxSlack > params.compensatorWarnCm) {
    return { ...base, state: 'absorbed', level: 'warn', text: `La guía compensadora lo absorbe: ${detail}. Comprueba el ajuste antes de fabricar.` };
  }
  if (Math.max(maxSlack, frontDifference) <= params.compensatorNeededCm) {
    return { ...base, state: 'unneeded', level: 'ok', text: `No hace falta guía compensadora${selected ? ', aunque está elegida' : ''}: ${detail}.` };
  }
  const reason = maxSlack > params.compensatorNeededCm ? detail : `${formatNumber(frontDifference)} cm de diferencia entre frentes`;
  if (selected) {
    return { ...base, state: 'absorbed', level: 'ok', text: `La guía compensadora lo absorbe: ${reason}.` };
  }
  return { ...base, state: 'needed', level: 'warn', text: `Hace falta guía compensadora: ${reason}. Avisa a comercial y elige «Compensadora» en Tipo de guía.` };
}

function buildChecks({ squared, slack, level, text }, assumeSquare) {
  if (!squared) return [{ id: 'cuadran', level, text }];
  const side = slack.right > slack.left ? 'right' : slack.left > 0 ? 'left' : null;
  return [
    { id: 'cuadran', level: 'ok', text: assumeSquare ? 'Hueco declarado escuadrado.' : 'Las seis medidas cuadran.' },
    { id: 'escuadra', level, text, side }
  ];
}

function round1(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10) / 10;
}
