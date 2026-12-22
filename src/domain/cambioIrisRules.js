import { formatNumber } from './math.js';
import { resolveFabric } from './fabricCatalog.js';
import { calculateFabricUsage, calculateFabricUsageBothWays } from './fabricMath.js';
import { getIrisWindow } from './irisWindow.js';
import { resolveIrisGlassSize } from './irisParameters.js';
import { cambioTelaExtraError, normalizeFabricJobParameters, resolveCambioTelaExtraCm } from './fabricJobParameters.js';

// Cambio de tela de un Iris (Iván, 17/12/2026): medidas como el Cambio de tela y telón como el
// Iris nuevo (lona, lona con ventana o todo cristal). Evidencia: 14 cambios de Iris en RPS desde
// 2022 (spec 2026-12-17-cambio-iris-design.md).
const glassRollWidth = 140;
const lightFabric = /BLANC|MARFIL|CRUDO|LINO|BEIGE|CREMA/;

/** El toldo como un hueco escuadrado de frente × caída del pedido, para reutilizar la ventana del Iris. */
export function cambioIrisOpeningAwning(awning = {}) {
  return {
    ...awning,
    irisAssumeSquare: true,
    irisFrontTop: awning.width,
    irisExitLeft: awning.projection,
    irisFrontBottom: null,
    irisExitRight: null,
    irisDiagonal1: null,
    irisDiagonal2: null
  };
}

export function calculateCambioIris({ order, awning }) {
  const units = Math.max(1, Number(awning.units) || 1);
  const parameters = normalizeFabricJobParameters(order.parameters?.fabricJobs);
  const width = Number(awning.width) || 0;
  const projection = Number(awning.projection) || 0;
  const glassCurtain = awning.irisGlassCurtain === true;
  const telonChosen = glassCurtain || typeof awning.curtainHasWindow === 'boolean';
  const hasGlass = !glassCurtain && awning.curtainHasWindow === true;
  const newZip = awning.cambioIrisNewZip !== false;
  // Con todo cristal no hay lona de la que sacar el color: se elige en la tarjeta (Iván, 17/12/2026, Q-CI01).
  const chosenZipColor = normalizeCambioIrisZipColor(awning.cambioIrisZipColor);
  const modified = Boolean(awning.reglasModificadas);

  const extraError = cambioTelaExtraError(awning);
  const extra = Math.max(0, resolveCambioTelaExtraCm(awning) ?? 0);
  const fabricWidth = round1(width);
  const fabricDrop = round1(projection + extra);
  const window = getIrisWindow(cambioIrisOpeningAwning(awning));

  const fabricSelection = order.sameFabric !== false ? order.fabric : awning.fabric;
  const fabric = glassCurtain ? null : resolveFabric(fabricSelection);
  const glassSize = hasGlass || glassCurtain ? resolveIrisGlassSize(fabricWidth) : 0;
  // Con la ventana hasta arriba se enrolla cristal, no lona: lo sumado para enrolle y tubo
  // es cristal y la lona queda solo abajo (Iván, 17/12/2026, de principio; Q-CI03 pendiente de
  // confirmar si es mejor enrollar PVC y dejar de cristal solo lo que se ve).
  const glassHeight = hasGlass ? round1(window.height + (window.toTop ? extra : 0)) : 0;
  const glassPieces = glassCurtain ? Math.max(1, Math.ceil(fabricDrop / glassRollWidth))
    : hasGlass ? Math.max(1, Math.ceil(glassHeight / glassRollWidth)) : 0;
  // Solo la ventana que deja lona arriba divide la lona en dos franjas.
  const calculateUsage = hasGlass && !window.toTop
    ? calculateFabricUsage : calculateFabricUsageBothWays;
  const usage = glassCurtain || !fabric ? { panels: 0, ml: 0 } : calculateUsage({
    width: fabricWidth,
    drop: hasGlass ? Math.max(0, fabricDrop - glassHeight) : fabricDrop,
    units,
    rollWidth: fabric.width || 120,
    seamAllowanceCm: parameters.seamAllowanceCm,
    seamBaseCm: parameters.seamBaseCm
  });

  const errors = [];
  const warnings = [];
  if (!(width > 0) || !(projection > 0)) errors.push('Faltan el frente y la caída.');
  if (!telonChosen) errors.push('Falta el telón: lona, lona con ventana o todo cristal.');
  if (!glassCurtain && !fabric) {
    errors.push(fabricSelection ? `Tela no encontrada en el catálogo: "${fabricSelection}".` : `Falta indicar la tela en CAMBIO IRIS, OF ${awning.of}.`);
  }
  if (hasGlass && window.errors.length) errors.push(`Ventana incompleta: ${window.errors.map((item) => item.label).join(', ')}.`);
  if (extraError) errors.push(extraError);
  const glassOutOfCatalog = (hasGlass || glassCurtain) && fabricWidth > 0 && glassSize === 0;
  if (glassOutOfCatalog && !modified) {
    errors.push(`El frente de tela (${formatNumber(fabricWidth)} cm) supera los 450 cm, que es la pieza de cristal más larga que se compra. Consúltalo con compras, o activa una excepción técnica para continuar sin cristal.`);
  }
  if ((hasGlass || glassCurtain) && glassSize) warnings.push('El cristal estabilizado tarda alrededor de un mes. Pídelo en cuanto entre el pedido.');
  const glassText = window.toTop
    ? `Ventana hasta arriba con ${formatNumber(glassHeight)} cm de cristal (${formatNumber(window.height)} a la vista y ${formatNumber(extra)} para enrolle y tubo)`
    : `Ventana de ${formatNumber(window.height)} cm`;
  if (hasGlass && glassPieces > 1) warnings.push(`${glassText}: necesita ${glassPieces} piezas de cristal de 140 cm con empate horizontal. Confirma el empate con taller antes de confeccionar.`);
  if (glassCurtain && newZip && !chosenZipColor) errors.push('Falta el color de la cremallera (blanca o gris).');

  const valid = errors.length === 0;
  const zipCode = glassCurtain
    ? chosenZipColor === 'GRIS' ? 'ZIPXLGRIS' : 'ZIPXLBLAN'
    : fabric && lightFabric.test(String(fabric.description || '').toUpperCase()) ? 'ZIPXLBLAN' : 'ZIPXLGRIS';
  const zipMeters = newZip ? round2(2 * fabricDrop / 100 * units) : 0;
  const hemMeters = round2(2 * fabricWidth / 100 * units);
  const glassCode = glassSize ? `CRISESTP140${glassSize}C` : '';

  const materials = [];
  if (valid) {
    if (fabric) materials.push({ code: fabric.code, quantity: usage.ml, description: fabric.description });
    if (glassCode) materials.push({ code: glassCode, quantity: glassPieces * units, description: `CRISTAL ESTABILIZADO :140 AN :${glassSize}CM` });
    if (zipMeters > 0) materials.push({ code: zipCode, quantity: zipMeters, description: 'CREMALLERA XL ZIP (M)' });
    if (hemMeters > 0) materials.push({ code: 'VARILLAVAINARBLA', quantity: hemMeters, description: 'VARILLA VAINA RIGIDA 5,5 BLANCA (M)' });
  }

  const diagnostics = [
    ...errors.map((message) => ({ level: 'error', awningId: awning.id, message: `CAMBIO IRIS en OF ${awning.of}: ${message}` })),
    ...warnings.map((message) => ({ level: 'warn', awningId: awning.id, message: `CAMBIO IRIS en OF ${awning.of}: ${message}` }))
  ];
  if (modified && errors.length === 0) diagnostics.push({ level: 'warn', awningId: awning.id, message: `Excepción técnica en OF ${awning.of}: reglas de CAMBIO IRIS modificadas.` });

  const calculation = {
    model: 'CAMBIO IRIS', valid, minimumLine: 0,
    width: awning.width, projection: awning.projection,
    fabricWidth, fabricDrop,
    fabricMl: usage.ml, fabricPanels: usage.panels,
    fabricRotated: usage.rotated ?? false,
    mainFabricMl: usage.ml, mainFabricPanels: usage.panels, totalFabricMl: usage.ml,
    fabricCode: fabric?.code || '',
    fabricDescription: glassCurtain ? 'CRISTAL ESTABILIZADO' : fabric?.description || '',
    fabricRollWidth: fabric?.width || 120,
    structureLength: 0, stockLength: 0,
    fabricJobDropAllowanceCm: extra,
    glassCode: valid ? glassCode : '',
    glassSize,
    glassPieces: valid && glassCode ? glassPieces : 0,
    irisGlassCurtain: glassCurtain,
    irisWindowToTop: window.toTop,
    irisWindowHeight: hasGlass ? window.height : 0,
    irisGlassHeight: glassHeight,
    irisWindowFloorHeight: hasGlass ? window.floor : 0,
    cambioIrisNewZip: newZip,
    zipCode: zipMeters > 0 ? zipCode : '',
    zipMeters, hemMeters
  };

  return { of: awning.of, description: buildDescription(calculation), materials, despiece: null, diagnostics, calculation };
}

/** Color de la cremallera elegido en la tarjeta: 'BLANCA', 'GRIS' o '' si no se ha elegido. */
export function normalizeCambioIrisZipColor(value) {
  const clean = String(value || '').trim().toUpperCase();
  return clean === 'BLANCA' || clean === 'GRIS' ? clean : '';
}

function buildDescription(calculation) {
  const glass = calculation.glassPieces ? ` · ${calculation.glassPieces} ${calculation.glassPieces === 1 ? 'pieza' : 'piezas'} ${calculation.glassCode}` : '';
  return `CAMBIO IRIS ${formatNumber(calculation.fabricWidth)}x${formatNumber(calculation.fabricDrop)} · ${formatNumber(calculation.fabricMl)} ml${glass}`;
}

function round1(value) { return Math.round((Number(value) + Number.EPSILON) * 10) / 10; }
function round2(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100; }
