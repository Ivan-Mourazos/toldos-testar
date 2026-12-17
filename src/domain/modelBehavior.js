import behavior from './data/modelBehavior.json' with { type: 'json' };
import { lacadoNames } from './lacados.js';
import { arzuaProEstablishedProjections } from './arzuaProConstants.js';
import { galiciaEstablishedProjections } from './galiciaConstants.js';
import { coralBoxEstablishedProjections, perlaBoxEstablishedProjections } from './storbox400Constants.js';
import { cuarzoBoxEstablishedProjections } from './storbox250Parameters.js';
import { xacobeoEstablishedProjections } from './xacobeoParameters.js';
import { puntoRectoEstablishedProjections } from './puntoRectoParameters.js';
import { monoblock350EstablishedProjections } from './monoblock350Parameters.js';
import { ambarBoxEstablishedProjections } from './ambarBoxParameters.js';
import { agataBoxEstablishedProjections } from './agataBoxParameters.js';
import { normalizeModelName } from './modelNames.js';
import { resolverTipoEnrollable } from './enrollableOpciones.js';
import { models } from './catalog.js';

const fallbackModel = {
  tipo01: null,
  tipo02: null,
  multipleBrazos: false,
  implemented: false,
  workType: 'FULL_AWNING',
  diagram: 'GENERAL',
  dimensions: ['width', 'projection', 'valanceHeight']
};

export const modelNames = Object.keys(behavior.models);
export const fullAwningModelNames = modelNames.filter((model) => behavior.models[model].workType === 'FULL_AWNING');
export const fabricOnlyModelNames = modelNames.filter((model) => behavior.models[model].workType === 'FABRIC_ONLY');

export const formOptions = { ...behavior.options, lacados: lacadoNames };

export const fabricDiagramOptions = Object.freeze({
  AUTO: Object.freeze({ value: '', label: 'AUTOMÁTICO' }),
  TOLDO_VELCRO: Object.freeze({ value: 'TOLDO-VELCRO', label: 'TOLDO CON VELCRO' }),
  CAMBIO_ENROLLABLE: Object.freeze({ value: 'CAMBIO ENROLLABLE', label: 'CAMBIO ENROLLABLE' }),
  SUPLEMENTO: Object.freeze({ value: 'SUPLEMENTO', label: 'SUPLEMENTO' })
});

const normalizedFabricDiagramValues = new Map([
  ['', ''],
  ['AUTO', ''],
  ['AUTOMATICO', ''],
  ['TOLDO-VELCRO', 'TOLDO-VELCRO'],
  ['TOLDO VELCRO', 'TOLDO-VELCRO'],
  ['TOLDO CON VELCRO', 'TOLDO-VELCRO'],
  ['CAMBIO ENROLLABLE', 'CAMBIO ENROLLABLE'],
  ['CAMBIO-ENROLLABLE', 'CAMBIO ENROLLABLE'],
  ['SUPLEMENTO', 'SUPLEMENTO']
]);

export function getModelBehavior(modelCode) {
  const code = normalizeModelName(modelCode);
  return behavior.models[code] || fallbackModel;
}

export function getModelWorkType(modelCode) {
  return getModelBehavior(modelCode).workType || 'FULL_AWNING';
}

export function isFabricOnlyModel(modelCode) {
  return getModelWorkType(modelCode) === 'FABRIC_ONLY';
}

// Los toldos verticales llaman "caída" a la medida que en los demás es la
// "salida": la tela baja en vertical en vez de proyectarse hacia fuera.
//
// Lo decide la familia del catálogo y no el `tipo01`, aunque `tipo01` sea el
// que suena a comportamiento. El motivo es que `tipo01` gobierna además qué
// dispositivos ofrece el formulario y qué campos se muestran: MAXISCREEM es un
// vertical que por dentro se rellena como un cofre, y HERA no declara tipo01
// para no pedir colocación ni tipo de pared. Colgar el rótulo de ahí obligaría
// a cambiarles el comportamiento para corregir una palabra.
const verticalAwningModels = new Set(
  models.filter((model) => model.family === 'VERTICAL').map((model) => model.code)
);

export function isVerticalAwningModel(modelCode) {
  return verticalAwningModels.has(normalizeModelName(modelCode));
}

export function needsValanceFinish(awningOrModel, valanceHeight) {
  const awning = typeof awningOrModel === 'object' && awningOrModel !== null
    ? awningOrModel
    : { model: awningOrModel, valanceHeight };
  const model = normalizeModelName(awning.model);
  return model === 'BAMBALINA' || Number(awning.valanceHeight) > 0;
}

export function normalizeValanceFinish(awningOrModel, currentFinish = '') {
  if (!needsValanceFinish(awningOrModel)) return '';
  const finish = String(currentFinish || '').trim().toUpperCase();
  return finish || 'COMO TELA';
}

export function getModelDiagram(modelCode) {
  return getModelBehavior(modelCode).diagram || 'GENERAL';
}

export function getFabricDiagramOptions(modelCode) {
  const code = normalizeModelName(modelCode);
  const modelBehavior = behavior.models[code];
  const options = [fabricDiagramOptions.AUTO];
  if (!modelBehavior || code.startsWith('FALDON ')) return options;

  const diagram = modelBehavior.diagram || 'GENERAL';
  if (diagram === 'ENROLLABLE') return [...options, fabricDiagramOptions.CAMBIO_ENROLLABLE];
  if (diagram === 'BAMBALINA') return [...options, fabricDiagramOptions.SUPLEMENTO];
  if (diagram === 'HERA' || diagram === 'ANTICA' || diagram === 'SOLAPAS' || diagram === 'EMBUDO' || diagram.startsWith('CORTINA')) return options;
  return [...options, fabricDiagramOptions.TOLDO_VELCRO];
}

export function normalizeFabricDiagramOverride(modelCode, value) {
  const cleanValue = String(value || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ');
  const normalizedValue = normalizedFabricDiagramValues.get(cleanValue);
  if (!normalizedValue) return '';
  const validValues = getFabricDiagramOptions(modelCode).map((option) => option.value);
  return validValues.includes(normalizedValue) ? normalizedValue : '';
}

export function getAwningDiagram(awning) {
  const model = String(awning?.model || '').toUpperCase();
  if (!model.includes('CORTINA') && model !== 'ELECTRA' && model !== 'SELENA') return getModelDiagram(model);
  const finish = awning?.curtainFinish === 'VELCRO' ? 'VELCRO'
    : awning?.curtainBottomFinish === 'ET' || awning?.curtainFinish === 'TUBO' ? 'TUBO' : 'NORMAL';
  if (awning?.curtainHasWindow) {
    if (finish === 'VELCRO') return 'CORTINA-VENTANA-VELCRO';
    if (finish === 'TUBO') return 'CORTINA-TUBO-VENTANA';
    return 'CORTINA-VENTANA';
  }
  if (finish === 'VELCRO') return 'CORTINA-VELCRO';
  if (finish === 'TUBO') return 'CORTINA-TUBO';
  return 'CORTINA-SIN-VENTANA';
}

export function getRequiredDimensions(modelCode) {
  const code = String(modelCode || '').toUpperCase();
  if (code === 'BAMBALINA') return ['width', 'valanceHeight'];
  return (getModelBehavior(code).dimensions || fallbackModel.dimensions).filter((field) => field !== 'valanceHeight');
}

export function getFieldVisibility({ model, device }) {
  const modelBehavior = getModelBehavior(model);
  const hasInstallation = modelBehavior.tipo01 !== null;
  const isCofre = modelBehavior.tipo01 === 'COFRE';
  const cleanDevice = String(device || '').toUpperCase();
  const isMotor = cleanDevice === 'MOTOR';
  const isMachine = cleanDevice.includes('MAQ') || cleanDevice === 'MAQUINA';

  return {
    workType: modelBehavior.workType,
    fabricOnly: modelBehavior.workType === 'FABRIC_ONLY',
    dimensions: modelBehavior.dimensions || fallbackModel.dimensions,
    requiresStructureColor: modelBehavior.workType === 'FULL_AWNING' && modelBehavior.requiresStructureColor !== false,
    requiresRotFabric: modelBehavior.requiresRotFabric !== false,
    tubeLoad: modelBehavior.tipo02 === 'TUBO DE CARGA',
    submodel: modelBehavior.tipo02 === 'SUBMODELO',
    device: hasInstallation,
    deviceOptions: modelBehavior.deviceOptions || (isCofre ? behavior.options.dispositivosCofre : behavior.options.dispositivos),
    sensor: hasInstallation && isMotor && modelBehavior.sensors !== false,
    motorLocation: hasInstallation && isMotor,
    machineLocation: hasInstallation && isMachine,
    // Selena puede llevar ventana, como Cortina (Iván, 22/09/2026); su confección
    // es siempre normal, así que no se pregunta.
    curtainWindow: model === 'SELENA',
    crankHeight: hasInstallation && isMachine,
    placement: hasInstallation,
    wallType: hasInstallation,
    arms: modelBehavior.multipleBrazos
  };
}

export function getEstablishedProjections(modelCode) {
  const code = normalizeModelName(modelCode);
  if (code === 'ARZUA PRO') return arzuaProEstablishedProjections;
  if (code === 'GALICIA') return galiciaEstablishedProjections;
  if (code === 'CORAL BOX') return coralBoxEstablishedProjections;
  if (code === 'PERLA BOX') return perlaBoxEstablishedProjections;
  if (code === 'CUARZO BOX') return cuarzoBoxEstablishedProjections;
  if (code === 'XACOBEO') return xacobeoEstablishedProjections;
  if (code === 'PUNTO RECTO') return puntoRectoEstablishedProjections;
  if (code === 'MONOBLOCK 350') return monoblock350EstablishedProjections;
  if (code === 'AMBAR BOX') return ambarBoxEstablishedProjections;
  if (code === 'AGATA BOX') return agataBoxEstablishedProjections;
  return null;
}

export function getFabricPatternDiagram(awning = {}, cadDiagram = getAwningDiagram(awning)) {
  const model = String(awning.model || '').trim().toUpperCase();
  if (model === 'EMBUDO') return 'EMBUDO';
  // Cambio Iris (17/12/2026): con ventana, el dibujo del telón del Iris; si no, el de un cambio de tela.
  if (model === 'CAMBIO IRIS') return awning.curtainHasWindow === true && awning.irisGlassCurtain !== true ? 'IRIS' : 'GENERAL';
  // El tipo (nuevo o cambio de tela) manda sobre el dibujo elegido a mano.
  if (model === 'ENROLLABLE') return resolverTipoEnrollable(awning) === 'CAMBIO TELA' ? 'CAMBIO ENROLLABLE' : 'ENROLLABLE';
  const override = normalizeFabricDiagramOverride(model, awning.fabricDiagramOverride);
  if (override) return override;
  if (model.startsWith('HERA')) return 'HERA';
  if (model.includes('CORTINA') || cadDiagram.startsWith('CORTINA')) return cadDiagram;
  if (model === 'SOLAPAS') return 'SOLAPAS';
  if (model === 'ENROLLABLE') return 'ENROLLABLE';
  if (model === 'BAMBALINA') return 'BAMBALINA';
  if (model.includes('ANTICA')) return 'ANTICA';
  if (model === 'IRIS') return 'IRIS';
  return 'GENERAL';
}

