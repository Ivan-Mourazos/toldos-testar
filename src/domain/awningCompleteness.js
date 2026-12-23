/**
 * Qué le falta a un toldo para darlo por completo. Es la única regla: la usan
 * la tarjeta del formulario, el cálculo y, a través de sus errores, la
 * generación de archivos. Hasta el 21/09/2026 la tarjeta tenía la suya propia y
 * el cálculo no exigía curva, remate ni rotulación, así que un toldo con bamba
 * y sin curva llegaba al planteamiento definitivo diciendo "SIN BAMBA".
 */
import { getFieldVisibility, getRequiredDimensions, normalizeValanceFinish } from './modelBehavior.js';
import { normalizeAnticaVariant, resolveAnticaRoundEntry } from './anticaRules.js';
import { anticaMissingConfig, isLegacyAnticaConfig } from './anticaConfig.js';
import { electraMotors } from './electraParameters.js';
import { irisAsksBoxShape, normalizeIrisBoxShape } from './irisParameters.js';
import { resolveFabric } from './fabricCatalog.js';
import { cambioTelaExtraError } from './fabricJobParameters.js';
import { curtainEtErrors, normalizeCurtainConfiguration, curtainWindowDrawingHeight, isConfiguredCurtain } from './curtainConfiguration.js';
import { getIrisWindow } from './irisWindow.js';
import { cambioIrisOpeningAwning, normalizeCambioIrisZipColor } from './cambioIrisRules.js';
import { solapaCompletenessIssues } from './solapasRules.js';
import { embudoIssues } from './embudoConfiguration.js';
import { faldonIssues } from './faldonConfiguration.js';
import { resolverDelanteEnrollable, resolverTipoEnrollable } from './enrollableOpciones.js';

const windowDimensions = [
  ['curtainWindowExit', 'salida ventana'],
  ['curtainWindowCorner', 'esquina'],
  ['curtainWindowFloorHeight', 'suelo-ventana'],
  ['curtainWindowHeight', 'altura ventana']
];

// Orden en que se rellena la tarjeta: el FALTA se lee de arriba abajo, igual que los
// campos. Antes salía en el orden de las comprobaciones ("OF · tela · dispositivo ·
// tubo de carga · frente…"). Lo que no está en la lista va al final, en su orden.
const fillOrder = [
  'fabric', 'fabricRollWidth', 'valanceRollWidth', 'of', 'rollerJob', 'width', 'projection', 'rollerFront', 'cambioTelaExtraCm', 'valanceHeight', 'valanceCurve', 'remate', 'remateColor',
  'submodel', 'irisFrontTop', 'irisExitLeft', 'irisBoxShape', 'anticaVariant', 'anticaSupport', 'anticaSupportHeight', 'anticaLoadTube', 'anticaTubeDiameterMm', 'anticaCounterweight', 'electraSupport', 'armCount', 'tubeLoad',
  'heraChainColor', 'height', 'heraJoin', 'heraTopFinish', 'heraBottomFinish', 'heraInteriorFace',
  'curtainHasWindow', 'curtainFinish', 'curtainEtName', 'curtainEtIncreaseCm', 'curtainEtMarkCm', ...windowDimensions.map(([field]) => field),
  'structureColor', 'rotFabric', 'rotValance', 'device', 'motorPower', 'machineSide', 'crankHeight', 'placement'
];

/**
 * @param {{ field: string, label: string }[]} missing
 * @returns {{ field: string, label: string }[]}
 */
function byFillOrder(missing) {
  const rank = (field) => { const index = fillOrder.indexOf(field); return index === -1 ? fillOrder.length : index; };
  return missing.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item.field) - rank(b.item.field) || a.index - b.index).map(({ item }) => item);
}

function dimensionLabel(model, field) {
  // Cambio Antica pregunta por la tela vieja: el aviso dice lo mismo que el campo (Iván, 25/10/2026).
  if (model === 'CAMBIO ANTICA' && field === 'width') return 'frente de tela';
  if (model === 'CAMBIO ANTICA' && field === 'projection') return 'caída de tela';
  if (field === 'width') return 'frente';
  // La misma palabra que el rótulo del campo en la tarjeta: solo Selena y
  // Electra dicen caída; Cortina, aunque sea vertical, pregunta por la salida.
  if (field === 'projection') return model === 'SELENA' || model === 'ELECTRA' ? 'caída' : 'salida';
  if (field === 'valanceHeight') return 'alto terminado';
  if (field === 'irisFrontTop') return 'frente superior';
  if (field === 'irisExitLeft') return 'salida izquierda';
  return field;
}

// Modelos cuya regla exige colocación (el resto la pregunta pero no la necesita).
const placementRequired = new Set(['AGATA BOX', 'AMBAR BOX', 'ELECTRA', 'IRIS', 'MAXISCREEM', 'MONOBLOCK 350']);
// HERA y Selena llevan su propia comprobación de tela.
const fabricOwnCheck = new Set(['HERA', 'SELENA']);

// Se comprueba también antes de entrar en las reglas de cálculo. No hace falta
// volver a validar todos los demás campos para saber si falta una anchura.
export function getMissingFabricWidths(awning, order) {
  if (!order) return [];
  const missing = [];
  const irisGlass = (awning.model === 'IRIS' || awning.model === 'CAMBIO IRIS') && awning.irisGlassCurtain === true;
  const fabric = resolveFabric(order.sameFabric !== false ? order.fabric : awning.fabric);
  if (!irisGlass && fabric && !(Number.isFinite(fabric.width) && fabric.width > 0)) missing.push({ field: 'fabricRollWidth', label: 'ancho de rollo' });
  const hasValance = awning.model === 'BAMBALINA' || Number(awning.valanceHeight) > 0;
  const valance = hasValance && resolveFabric(awning.valanceFabric);
  if (valance && !(Number.isFinite(valance.width) && valance.width > 0)) missing.push({ field: 'valanceRollWidth', label: 'ancho de rollo de bamba' });
  return missing;
}

// `order` (opcional) trae la tela del pedido: con "misma tela" la tela no está en
// el toldo. Sin `order` no se comprueba la tela.
/**
 * @param {any} awning
 * @param {{ fabric?: string, sameFabric?: boolean } | null} [order]
 */
export function getMissingFields(awning, order = null) {
  const missing = [];
  const add = (field, label) => {
    if (!missing.some((item) => item.field === field)) missing.push({ field, label });
  };
  const model = String(awning?.model || '').toUpperCase();
  if (!model) return [{ field: 'model', label: 'modelo' }];

  const fields = getFieldVisibility({ model, device: awning.device });
  const device = String(awning.device || '').toUpperCase();
  const isElectra = model === 'ELECTRA';
  const isHera = model === 'HERA';
  const isSelena = model === 'SELENA';
  const isAntica = model === 'ANTICA' || model === 'CAMBIO ANTICA';
  const curtain = model.includes('CORTINA') || isElectra;
  const standaloneValance = model === 'BAMBALINA';
  const hasValance = standaloneValance || Number(awning.valanceHeight) > 0;

  if (!awning.of) add('of', 'OF');
  if ((model === 'CAMBIO TELA' || model === 'CAMBIO IRIS') && cambioTelaExtraError(awning)) add('cambioTelaExtraCm', 'suma para enrolle y tubo válida');
  // Lo mismo que exigía cada modelo en su cálculo y la tarjeta no decía: la tarjeta
  // ponía "FALTA · rotulación" y el cálculo "falta tela y dispositivo" (pedido 4611).
  // Un Iris de cristal no lleva lona (Iván, 07/10/2026, AR2604748).
  const irisGlass = (model === 'IRIS' || model === 'CAMBIO IRIS') && awning.irisGlassCurtain === true;
  for (const { field, label } of getMissingFabricWidths(awning, order)) add(field, label);
  if (order && fields.workType === 'FULL_AWNING' && !fabricOwnCheck.has(model) && !irisGlass) {
    const fabric = order.sameFabric !== false ? order.fabric : awning.fabric;
    // Un texto que no es una tela del catálogo (escrito sin elegir opción) tampoco vale.
    if (!String(fabric || '').trim() || !resolveFabric(fabric)) add('fabric', 'tela');
  }
  if (fields.device && !device) add('device', 'dispositivo');
  if (fields.crankHeight && !Number(awning.crankHeight)) add('crankHeight', 'altura manivela');
  // Sin tubo elegido, Arzúa y Galicia lo proponen según el destino.
  if (fields.tubeLoad && !awning.tubeLoad && !awning.destination) add('tubeLoad', 'tubo de carga');
  if (fields.device && placementRequired.has(model) && !awning.placement) add('placement', 'colocación');
  if (fields.submodel && !awning.submodel) add('submodel', 'variante');
  if (isElectra && !awning.electraSupport) add('electraSupport', 'tipo de soporte');
  for (const field of getRequiredDimensions(model)) {
    if (!Number(awning[field])) add(field, dimensionLabel(model, field));
  }
  if (model === 'SOLAPAS') {
    for (const { field, label } of solapaCompletenessIssues(awning)) add(field, label);
  }
  if (model.startsWith('FALDON ')) {
    const tipo = model === 'FALDON FRONTAL' ? 'FRONTAL' : 'LATERAL';
    for (const { field, label } of faldonIssues({ ...awning.faldon, tipo })) add(field, label);
    if (order && !resolveFabric(order.sameFabric !== false ? order.fabric : awning.fabric)) add('fabric', 'tela');
  }
  if (model === 'EMBUDO') {
    for (const { field, label } of embudoIssues(awning.embudo)) add(field, label);
    if (order) {
      const fabric = resolveFabric(order.sameFabric !== false ? order.fabric : awning.fabric);
      if (fabric?.material?.trim().toUpperCase() !== 'PLASTICA (LONA)') add('fabric', 'lona de PVC');
    }
  }
  if (model === 'ENROLLABLE') {
    if (!resolverTipoEnrollable(awning)) add('rollerJob', 'nuevo o cambio de tela');
    if (!resolverDelanteEnrollable(awning)) add('rollerFront', 'pletina o varilla');
  }
  if (isHera) {
    const withChain = awning.submodel !== 'HERA 56 MOTOR';
    if (!awning.heraJoin) add('heraJoin', 'empate');
    if (withChain && !Number(awning.height)) add('height', 'altura instalación');
    if (!awning.heraTopFinish) add('heraTopFinish', 'remate superior');
    if (!awning.heraBottomFinish) add('heraBottomFinish', 'remate inferior');
    if (!awning.heraInteriorFace) add('heraInteriorFace', 'cara interior');
    // El kit Swift y el adaptador van en blanco o negro también a motor.
    if (!awning.heraChainColor) add('heraChainColor', withChain ? 'color cadena' : 'color mecanismos');
  }
  // Iris también pregunta si lleva ventana de cristal: su cálculo ya lo exigía
  // y la tarjeta no, así que el toldo quedaba sin calcular sin decir por qué.
  // En el Iris el campo se llama «Telón»: con «ventana», el enlace de FALTA no lo encontraba
  // y llevaba al OF (revisión del 16/10/2026).
  if ((curtain || isSelena || (model === 'IRIS' && !irisGlass)) && typeof awning.curtainHasWindow !== 'boolean') add('curtainHasWindow', model === 'IRIS' ? 'telón' : 'ventana');
  // Redondo o cuadrado cambia el perfil inferior y las tapas del cofre (taller, 24/09/2026).
  if (model === 'IRIS' && awning.irisAssumeSquare !== true) {
    for (const [field, label] of [['irisFrontBottom', 'frente inferior'], ['irisExitRight', 'salida derecha'],
      ['irisDiagonal1', 'diagonal 1'], ['irisDiagonal2', 'diagonal 2']]) {
      if (!(Number(awning[field]) > 0)) add(field, label);
    }
  }
  if (model === 'IRIS' && irisAsksBoxShape(awning) && !normalizeIrisBoxShape(awning.irisBoxShape)) add('irisBoxShape', 'forma del cofre');
  if (model === 'IRIS') {
    for (const { field, label } of getIrisWindow(awning).errors) add(field, label);
  }
  if (model === 'CAMBIO IRIS' && irisGlass && awning.cambioIrisNewZip !== false && !normalizeCambioIrisZipColor(awning.cambioIrisZipColor)) add('cambioIrisZipColor', 'color de la cremallera');
  if (model === 'CAMBIO IRIS' && !irisGlass) {
    if (typeof awning.curtainHasWindow !== 'boolean') add('curtainHasWindow', 'telón');
    if (awning.curtainHasWindow === true) {
      for (const { field, label } of getIrisWindow(cambioIrisOpeningAwning(awning)).errors) add(field, label);
    }
  }
  if (curtain && !awning.curtainFinish) add('curtainFinish', isConfiguredCurtain(awning) ? 'laterales' : 'confección');
  for (const [field, label] of curtainEtErrors(normalizeCurtainConfiguration(awning))) add(field, label);
  if (isConfiguredCurtain(awning) && awning.curtainFabricAdjustment === 'PERSONALIZADO' && awning.curtainFabricAdjustmentCm == null) add('curtainFabricAdjustmentCm', 'ajuste de salida');
  if ((curtain || isSelena) && awning.curtainHasWindow === true) {
    for (const [field, label] of windowDimensions) {
      if (field === 'curtainWindowExit' && isConfiguredCurtain(awning)) continue;
      if (!Number(awning[field])) add(field, label);
    }
    if (isConfiguredCurtain(awning) && Number(awning.curtainWindowFloorHeight) > 0 && curtainWindowDrawingHeight(awning) <= 0) add('curtainWindowFloorHeight', 'distancia a ventana mayor que el descuento de suelo');
  }
  if (isElectra && device === 'MOTOR' && !electraMotors.some(({ value }) => value === awning.motorPower)) add('motorPower', 'motor Electra');
  if (fields.motorLocation && !awning.machineSide) add('machineSide', 'posición del motor');
  if ((isElectra || isSelena) && fields.machineLocation && !awning.machineSide) add('machineSide', 'lado máquina');
  if (isAntica && !isLegacyAnticaConfig(awning)) {
    for (const [field, label] of anticaMissingConfig({ ...awning, model })) add(field, label);
  } else if (model === 'ANTICA') {
    const variant = normalizeAnticaVariant(awning.anticaVariant);
    const needsSupportHeight = variant === 'SOPORTE FIJO 3 AGUJEROS' || Boolean(resolveAnticaRoundEntry(variant));
    if (needsSupportHeight && !Number(awning.anticaSupportHeight)) add('anticaSupportHeight', 'altura soporte-brazo');
  }
  if (hasValance) {
    const finish = normalizeValanceFinish(awning, awning.remate);
    if (!awning.valanceCurve) add('valanceCurve', 'curva bamba');
    if (!finish) add('remate', 'remate');
    if (finish === 'OTRO' && !awning.remateColor) add('remateColor', 'color remate');
  }
  if (fields.requiresRotFabric && !standaloneValance && !awning.rotFabric) add('rotFabric', 'rotulación tela');
  if (hasValance && !awning.rotValance) add('rotValance', 'rotulación bamba');
  if (fields.requiresStructureColor && !awning.structureColor) add('structureColor', 'lacado');
  return byFillOrder(missing);
}

export function describeMissing(missing) {
  const labels = missing.map((item) => item.label);
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}`;
}

/** @param {{ letra?: string, posicionLetra?: number } | null | undefined} toldo @param {number} indice */
export function letraToldo(toldo, indice) {
  return (typeof toldo?.letra === 'string' && toldo.letra) || awningLetter(toldo?.posicionLetra ?? indice);
}

export function avisoLetrasDuplicadas(elementos) {
  const vistas = new Set();
  const repetidas = new Set();
  for (const { letter } of elementos) {
    if (vistas.has(letter)) repetidas.add(letter);
    vistas.add(letter);
  }
  if (repetidas.size === 1) return `La letra ${[...repetidas][0]} está repetida. Cambia la letra de uno de esos toldos.`;
  if (repetidas.size > 1) return `Las letras ${[...repetidas].join(', ')} están repetidas. Cambia las letras de esos toldos.`;
  return null;
}

export const avisoLetrasPedido = (toldos) =>
  avisoLetrasDuplicadas(toldos.map((toldo, indice) => ({ letter: letraToldo(toldo, indice) })));

export function awningLetter(index) {
  let value = index + 1;
  let label = '';
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}
