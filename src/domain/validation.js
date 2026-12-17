import { normalizeDrawingParameters } from './drawingParameters.js';
import { normalizeCambioIrisZipColor } from './cambioIrisRules.js';
import { fabricDropAdjustmentCm } from './fabricDropAdjustment.js';
import { normalizeFabricImage } from './fabricImage.js';
import { normalizeStructureEdit } from './structureEdits.js';
import { roundQuantity } from './math.js';
import { normalizarBastillasBamba } from './corteLona/bambalina.js';
import { normalizeArzuaProParameters } from './arzuaProParameters.js';
import { normalizeGaliciaParameters } from './galiciaParameters.js';
import { normalizeCoralBoxParameters, normalizePerlaBoxParameters } from './storbox400Parameters.js';
import { normalizeCuarzoBoxParameters } from './storbox250Parameters.js';
import { normalizeXacobeoParameters } from './xacobeoParameters.js';
import { normalizePuntoRectoParameters } from './puntoRectoParameters.js';
import { normalizeAnticaMeasurementMode, normalizeAnticaVariant } from './anticaRules.js';
import { anticaLoadTubes, anticaSupports } from './anticaConfig.js';
import { normalizeMonoblock350Parameters } from './monoblock350Parameters.js';
import { normalizeMaxiscreemParameters } from './maxiscreemParameters.js';
import { normalizeAmbarBoxParameters } from './ambarBoxParameters.js';
import { normalizeAgataBoxParameters } from './agataBoxParameters.js';
import { normalizeFabricJobParameters, resolveCambioTelaExtraCm } from './fabricJobParameters.js';
import { normalizeCortinaParameters } from './cortinaParameters.js';
import { normalizeElectraMotor, normalizeElectraParameters, normalizeElectraSupport, normalizeElectraVariant } from './electraParameters.js';
import {
  irisGuideFixingForPlacement,
  normalizeIrisBoxShape,
  normalizeIrisGuideType,
  normalizeIrisSubmodel
} from './irisParameters.js';
import { normalizeSelenaParameters } from './selenaParameters.js';
import { normalizeCambioCortinaParameters } from './cambioCortinaParameters.js';
import { getModelWorkType, normalizeFabricDiagramOverride, normalizeValanceFinish } from './modelBehavior.js';
import { normalizeModelName } from './modelNames.js';
import { normalizeDropArmModeForModel, supportsVerticalDropArm } from './dropArmMode.js';
import { inferHeraVariant, normalizeHeraJoin } from './heraParameters.js';
import { collectFabricMaterialKeys, roundFabricMeters } from './reservationFabrics.js';
import { normalizeSolapas } from './solapasRules.js';
import { normalizeEmbudo } from './embudoConfiguration.js';
import { normalizeFaldon } from './faldonConfiguration.js';
import { resolverDelanteEnrollable, resolverTipoEnrollable } from './enrollableOpciones.js';

export function normalizeOrder(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('La solicitud no tiene formato válido.');
  }

  const orderCode = cleanText(payload.orderCode || payload.pedido || '');
  const awnings = Array.isArray(payload.awnings) ? payload.awnings : [];

  if (awnings.length === 0) {
    throw new Error('Añade al menos un toldo.');
  }

  return {
    orderCode,
    customer: cleanText(payload.customer),
    orderDate: cleanText(payload.orderDate),
    technician: cleanText(payload.technician),
    reviewer: cleanText(payload.reviewer),
    fabric: cleanText(payload.fabric),
    sameFabric: payload.sameFabric !== false,
    remate: cleanText(payload.remate),
    remateColor: cleanText(payload.remateColor),
    structureColor: cleanText(payload.structureColor),
    rotTela: cleanText(payload.rotTela).toUpperCase(),
    rotBamba: cleanText(payload.rotBamba).toUpperCase(),
    notes: cleanText(payload.notes),
    parameters: {
      arzuaPro: normalizeArzuaProParameters(payload.parameters?.arzuaPro),
      galicia: normalizeGaliciaParameters(payload.parameters?.galicia),
      perlaBox: normalizePerlaBoxParameters(payload.parameters?.perlaBox || payload.parameters?.storbox400),
      coralBox: normalizeCoralBoxParameters(payload.parameters?.coralBox),
      cuarzoBox: normalizeCuarzoBoxParameters(payload.parameters?.cuarzoBox),
      xacobeo: normalizeXacobeoParameters(payload.parameters?.xacobeo),
      puntoRecto: normalizePuntoRectoParameters(payload.parameters?.puntoRecto),
      monoblock350: normalizeMonoblock350Parameters(payload.parameters?.monoblock350),
      maxiscreem: normalizeMaxiscreemParameters(payload.parameters?.maxiscreem),
      ambarBox: normalizeAmbarBoxParameters(payload.parameters?.ambarBox),
      agataBox: normalizeAgataBoxParameters(payload.parameters?.agataBox),
      fabricJobs: normalizeFabricJobParameters(payload.parameters?.fabricJobs),
      cortina: normalizeCortinaParameters(payload.parameters?.cortina),
      electra: normalizeElectraParameters(payload.parameters?.electra),
      selena: normalizeSelenaParameters(payload.parameters?.selena),
      cambioCortina: normalizeCambioCortinaParameters(payload.parameters?.cambioCortina),
      // Biblioteca de dibujos de Parámetros: sin esto el servidor la perdía al normalizar
      // y ningún dibujo de la biblioteca llegaba al PDF (25/09/2026).
      drawings: normalizeDrawingParameters(payload.parameters?.drawings)
    },
    awnings: awnings.map((awning, index) => normalizeAwning(awning, index, payload))
  };
}

export function normalizeReservation(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('La solicitud no tiene formato válido.');
  }

  const orderCode = cleanText(payload.orderCode || payload.pedido || '');
  const ofs = Array.isArray(payload.ofs) ? payload.ofs : [];

  if (ofs.length === 0) {
    throw new Error('Añade al menos una OF.');
  }

  const fabricKeys = collectFabricMaterialKeys(ofs);
  const normalized = {
    orderCode,
    ofs: ofs.map((ofBlock, index) => normalizeOfBlock(ofBlock, index))
  };
  const consolidated = consolidateReservation(normalized);
  return {
    ...consolidated,
    ofs: consolidated.ofs.map((ofBlock) => ({
      ...ofBlock,
      materials: ofBlock.materials.map((material) => fabricKeys.has(materialKey(ofBlock.of, material.code))
        ? { ...material, quantity: roundFabricMeters(material.quantity) }
        : material)
    }))
  };
}

function materialKey(of, code) {
  return `${cleanText(of).toUpperCase()}||${cleanText(code).toUpperCase()}`;
}

function normalizeAwning(awning, _index, legacyOrder = {}) {
  const letra = awning?.letra;
  if (letra != null && letra !== '' && (typeof letra !== 'string' || !/^[A-Z]{1,2}$/.test(letra))) {
    throw new Error('La letra del toldo debe tener una o dos letras de la A a la Z en mayúsculas.');
  }
  const of = cleanText(awning?.of);
  const rawModel = cleanText(awning?.model).toUpperCase();
  const model = normalizeModelName(rawModel);
  const units = normalizeUnits(awning?.units);
  const width = numberOrDefault(awning?.width, 0);
  const projection = numberOrDefault(awning?.projection, 0);
  const device = cleanText(awning?.device).toUpperCase();
  const hasValance = typeof awning?.hasValance === 'boolean'
    ? awning.hasValance
    : numberOrDefault(awning?.valanceHeight, 0) > 0 ? true : null;
  const valanceHeight = hasValance === false ? 0 : numberOrDefault(awning?.valanceHeight, 0);
  const remate = normalizeValanceFinish({ model, valanceHeight }, awning?.remate || legacyOrder.remate);
  const submodel = model === 'HERA'
    ? inferHeraVariant({ model: rawModel, submodel: awning?.submodel, device })
    : model === 'ELECTRA'
      ? normalizeElectraVariant(awning?.submodel)
      : model === 'IRIS'
        ? normalizeIrisSubmodel(awning?.submodel)
        : cleanText(awning?.submodel).toUpperCase();

  return {
    id: cleanText(awning?.id),
    ...(letra ? { letra } : {}),
    ...(Number.isSafeInteger(awning?.posicionLetra) && awning.posicionLetra >= 0 ? { posicionLetra: awning.posicionLetra } : {}),
    workType: getModelWorkType(model),
    of,
    model,
    units,
    width,
    projection,
    dropArmMode: normalizeDropArmModeForModel(model, awning?.dropArmMode),
    dropArmVerticalAllowanceCm: supportsVerticalDropArm(model) ? nullableNumber(awning?.dropArmVerticalAllowanceCm) : null,
    height: numberOrDefault(awning?.height, 0),
    hasValance,
    armCount: numberOrDefault(awning?.armCount, 0),
    armConfiguration: model === 'ARZUA PRO' && awning?.armConfiguration === 'CROSSED' ? 'CROSSED' : 'STANDARD',
    crossedAdditionalTerminals: typeof awning?.crossedAdditionalTerminals === 'boolean' ? awning.crossedAdditionalTerminals : null,
    device,
    placement: cleanText(awning?.placement).toUpperCase(),
    wallType: cleanText(awning?.wallType).toUpperCase(),
    submodel,
    heraJoin: model === 'HERA' ? normalizeHeraJoin(awning?.heraJoin) : '',
    heraChainColor: model === 'HERA' && ['BLANCO', 'NEGRO'].includes(cleanText(awning?.heraChainColor).toUpperCase())
      ? cleanText(awning.heraChainColor).toUpperCase() : '',
    heraTopFinish: model === 'HERA' ? cleanText(awning?.heraTopFinish || 'VARILLA PLANA').toUpperCase() : '',
    heraBottomFinish: model === 'HERA' ? cleanText(awning?.heraBottomFinish).toUpperCase() : '',
    heraInteriorFace: model === 'HERA' && ['DERECHO', 'REVES', 'REVÉS'].includes(cleanText(awning?.heraInteriorFace).toUpperCase())
      ? cleanText(awning?.heraInteriorFace).toUpperCase().replace('REVES', 'REVÉS')
      : '',
    tubeLoad: cleanText(awning?.tubeLoad).toUpperCase(),
    destination: cleanText(awning?.destination).toUpperCase(),
    supportSystem: cleanText(awning?.supportSystem || 'AUTOMÁTICO').toUpperCase(),
    motorPower: model === 'ELECTRA'
      ? normalizeElectraMotorPower(device, awning?.motorPower)
      : cleanText(awning?.motorPower || 'AUTOMÁTICO').toUpperCase(),
    // Ágata Box: con interruptor lleva el Orea WT y no lleva mando (Iván, 05/11/2026).
    motorControl: model === 'AGATA BOX' && cleanText(awning?.motorControl).toUpperCase() === 'INTERRUPTOR' ? 'INTERRUPTOR' : '',
    sensor: model === 'AGATA BOX' && cleanText(awning?.motorControl).toUpperCase() === 'INTERRUPTOR' ? '' : cleanText(awning?.sensor).toUpperCase(),
    machineSide: cleanText(awning?.machineSide).toUpperCase(),
    crankHeight: numberOrDefault(awning?.crankHeight, 0),
    anticaCrankColor: model === 'ANTICA' ? cleanText(awning?.anticaCrankColor || 'AUTOMÁTICO').toUpperCase() : '',
    curtainHasWindow: typeof awning?.curtainHasWindow === 'boolean' ? awning.curtainHasWindow : null,
    ...normalizeCurtainConfiguration({ ...awning, model }),
    curtainFinish: normalizeCurtainFinish(isConfiguredCurtain({ model }) && awning?.curtainFinish === 'TUBO' ? 'NORMAL' : awning?.curtainFinish),
    curtainSupport: normalizeCurtainSupport(model, awning?.curtainSupport),
    electraSupport: model === 'ELECTRA' ? normalizeElectraFormSupport(awning?.electraSupport, submodel) : '',
    electraGuideLock: model === 'ELECTRA' && String(awning?.electraGuideLock ?? '').toUpperCase() === 'PASADOR' ? 'PASADOR' : '',
    curtainWindowExit: numberOrDefault(awning?.curtainWindowExit, 0),
    curtainWindowCorner: numberOrDefault(awning?.curtainWindowCorner, 0),
    curtainWindowFloorHeight: numberOrDefault(awning?.curtainWindowFloorHeight, 0),
    curtainWindowHeight: numberOrDefault(awning?.curtainWindowHeight, 0),
    curtainWindowToTop: model === 'CAMBIO IRIS' && awning?.curtainHasWindow === true && awning?.irisGlassCurtain !== true && awning?.curtainWindowToTop === true,
    curtainFabricDeductionCm: numberOrDefault(awning?.curtainFabricDeductionCm, 0),
    curtainSkipBottomDeduction: model === 'CORTINA' && awning?.curtainSkipBottomDeduction === true,
    curtainTopFinish: model === 'CAMBIO CORTINA'
      ? cleanText(awning?.curtainTopFinish).toUpperCase() === 'REMACHADO' ? 'REMACHADO' : 'VARILLA'
      : '',
    solapas: model === 'SOLAPAS' ? normalizeSolapas(awning?.solapas, awning?.bastilla) : [],
    ...(model === 'EMBUDO' ? { embudo: normalizeEmbudo(awning?.embudo) } : {}),
    ...(model.startsWith('FALDON ') ? {
      faldon: normalizeFaldon({ ...awning?.faldon, tipo: model === 'FALDON FRONTAL' ? 'FRONTAL' : 'LATERAL' })
    } : {}),
    sideFinish: awning?.sideFinish === 'AL CORTE' ? 'AL CORTE' : 'BASTILLA',
    bastilla: model === 'SOLAPAS' && awning?.bastilla === true,
    curtainFabricWidthDiscountCm: nullableNumber(awning?.curtainFabricWidthDiscountCm),
    curtainRollTubeDiscountCm: nullableNumber(awning?.curtainRollTubeDiscountCm),
    curtainLoadProfileDiscountCm: nullableNumber(awning?.curtainLoadProfileDiscountCm),
    boxMinimumLineCm: nullableNumber(awning?.boxMinimumLineCm),
    boxProfileDiscountCm: nullableNumber(awning?.boxProfileDiscountCm),
    boxRollDiscountCm: nullableNumber(awning?.boxRollDiscountCm),
    boxFabricWidthDiscountCm: nullableNumber(awning?.boxFabricWidthDiscountCm),
    boxProtectorDiscountCm: nullableNumber(awning?.boxProtectorDiscountCm),
    xacMinimumLineCm: nullableNumber(awning?.xacMinimumLineCm),
    xacFabricWidthDiscountCm: nullableNumber(awning?.xacFabricWidthDiscountCm),
    xacRollDiscountCm: nullableNumber(awning?.xacRollDiscountCm),
    xacLoadBarDiscountCm: nullableNumber(awning?.xacLoadBarDiscountCm),
    pointFabricWidthDiscountCm: nullableNumber(awning?.pointFabricWidthDiscountCm),
    pointRollDiscountCm: nullableNumber(awning?.pointRollDiscountCm),
    pointLoadBarDiscountCm: nullableNumber(awning?.pointLoadBarDiscountCm),
    pointFabricDropMultiplier: nullableNumber(awning?.pointFabricDropMultiplier),
    pointFabricDropAllowanceCm: nullableNumber(awning?.pointFabricDropAllowanceCm),
    monoblockMinimumLineCm: nullableNumber(awning?.monoblockMinimumLineCm),
    monoblockMaximumLineCm: nullableNumber(awning?.monoblockMaximumLineCm),
    monoblockSupportCount: nullableNumber(awning?.monoblockSupportCount),
    monoblockFabricWidthDiscountCm: nullableNumber(awning?.monoblockFabricWidthDiscountCm),
    monoblockRollDiscountCm: nullableNumber(awning?.monoblockRollDiscountCm),
    monoblockLoadBarDiscountCm: nullableNumber(awning?.monoblockLoadBarDiscountCm),
    monoblockSquareBarDiscountCm: nullableNumber(awning?.monoblockSquareBarDiscountCm),
    monoblockFabricDropAllowanceCm: nullableNumber(awning?.monoblockFabricDropAllowanceCm),
    maxisFabricWidthDiscountCm: nullableNumber(awning?.maxisFabricWidthDiscountCm),
    maxisRollDiscountCm: nullableNumber(awning?.maxisRollDiscountCm),
    maxisLoadBarDiscountCm: nullableNumber(awning?.maxisLoadBarDiscountCm),
    maxisBoxProfileDiscountCm: nullableNumber(awning?.maxisBoxProfileDiscountCm),
    maxisFabricDropAllowanceCm: nullableNumber(awning?.maxisFabricDropAllowanceCm),
    electraFabricWidthDiscountCm: nullableNumber(awning?.electraFabricWidthDiscountCm),
    electraRollDiscountCm: nullableNumber(awning?.electraRollDiscountCm),
    electraLoadBarDiscountCm: nullableNumber(awning?.electraLoadBarDiscountCm),
    electraBoxProfileDiscountCm: nullableNumber(awning?.electraBoxProfileDiscountCm),
    electraGuideDiscountCm: nullableNumber(awning?.electraGuideDiscountCm),
    electraFabricDropAllowanceCm: nullableNumber(awning?.electraFabricDropAllowanceCm),
    // Ajuste de la caída de tela puesto en la tarjeta (Iván, 09/10/2026).
    fabricDropAdjustmentCm: fabricDropAdjustmentCm({ model, fabricDropAdjustmentCm: nullableNumber(awning?.fabricDropAdjustmentCm) ?? 0 }),
    irisGuideType: model === 'IRIS' ? normalizeIrisGuideType(awning?.irisGuideType) : '',
    // Sale de la colocación (Iván, 09/11/2026): frontal → FRONTAL; techo o entre paredes → ENTRE PAREDES.
    irisGuideFixing: model === 'IRIS' ? irisGuideFixingForPlacement(awning?.placement) : '',
    irisBoxShape: model === 'IRIS' ? normalizeIrisBoxShape(awning?.irisBoxShape) : '',
    irisWindBlock: model === 'IRIS' && awning?.irisWindBlock === true,
    irisGlassCurtain: (model === 'IRIS' || model === 'CAMBIO IRIS') && awning?.irisGlassCurtain === true,
    irisAssumeSquare: model === 'IRIS' && awning?.irisAssumeSquare === true,
    irisFrontTop: numberOrDefault(awning?.irisFrontTop, 0),
    irisFrontBottom: numberOrDefault(awning?.irisFrontBottom, 0),
    irisExitLeft: numberOrDefault(awning?.irisExitLeft, 0),
    irisExitRight: numberOrDefault(awning?.irisExitRight, 0),
    irisDiagonal1: numberOrDefault(awning?.irisDiagonal1, 0),
    irisDiagonal2: numberOrDefault(awning?.irisDiagonal2, 0),
    irisFabricDropAllowanceCm: nullableNumber(awning?.irisFabricDropAllowanceCm),
    ambarFabricWidthDiscountCm: nullableNumber(awning?.ambarFabricWidthDiscountCm),
    ambarRollDiscountCm: nullableNumber(awning?.ambarRollDiscountCm),
    ambarProfileDiscountCm: nullableNumber(awning?.ambarProfileDiscountCm),
    ambarFabricDropMultiplier: nullableNumber(awning?.ambarFabricDropMultiplier),
    ambarFabricDropAllowanceCm: nullableNumber(awning?.ambarFabricDropAllowanceCm),
    agataMinimumLineCm: nullableNumber(awning?.agataMinimumLineCm),
    agataSupportCount: nullableNumber(awning?.agataSupportCount),
    agataFabricWidthDiscountCm: nullableNumber(awning?.agataFabricWidthDiscountCm),
    agataRollDiscountCm: nullableNumber(awning?.agataRollDiscountCm),
    agataFabricDropAllowanceCm: nullableNumber(awning?.agataFabricDropAllowanceCm),
    fabricJobWidthAdjustmentCm: nullableNumber(awning?.fabricJobWidthAdjustmentCm),
    fabricJobDropAllowanceCm: nullableNumber(awning?.fabricJobDropAllowanceCm),
    fabricJobValanceExtraCm: nullableNumber(awning?.fabricJobValanceExtraCm),
    anticaVariant: normalizeAnticaVariant(awning?.anticaVariant),
    anticaMeasurementMode: model === 'CAMBIO ANTICA'
      ? normalizeAnticaMeasurementMode(awning?.anticaMeasurementMode, awning?.anticaVariant)
      : '',
    anticaSupportHeight: numberOrDefault(awning?.anticaSupportHeight, 0),
    ...normalizeAnticaConfig(model, awning),
    cambioAnticaExtraCm: nullableNumber(awning?.cambioAnticaExtraCm),
    cambioTelaExtraCm: model === 'CAMBIO TELA' || model === 'CAMBIO IRIS' ? resolveCambioTelaExtraCm(awning) : null,
    cambioIrisNewZip: awning?.cambioIrisNewZip !== false,
    cambioIrisZipColor: model === 'CAMBIO IRIS' ? normalizeCambioIrisZipColor(awning?.cambioIrisZipColor) : '',
    looseSide: ['IZQUIERDO', 'DERECHO'].includes(String(awning?.looseSide || '').toUpperCase()) ? String(awning.looseSide).toUpperCase() : '',
    valanceHeight,
    valanceCurve: cleanText(awning?.valanceCurve || legacyOrder.curvaBamba).toUpperCase(),
    valanceFabric: cleanText(awning?.valanceFabric || (legacyOrder.bambaDistinta ? legacyOrder.telaBamba : '')),
    fabricImage: normalizeFabricImage(awning?.fabricImage),
    fabricDiagramOverride: normalizeFabricDiagramOverride(model, awning?.fabricDiagramOverride),
    rollerJob: model === 'ENROLLABLE' ? resolverTipoEnrollable(awning) : '',
    rollerFront: model === 'ENROLLABLE' ? resolverDelanteEnrollable(awning) : '',
    workshopDrawingId: cleanText(awning?.workshopDrawingId),
    remate,
    remateColor: remate === 'OTRO' ? cleanText(awning?.remateColor || legacyOrder.remateColor) : '',
    structureColor: cleanText(awning?.structureColor || legacyOrder.structureColor).toUpperCase(),
    rotFabric: cleanText(awning?.rotFabric || legacyOrder.rotTela).toUpperCase(),
    rotValance: cleanText(awning?.rotValance || legacyOrder.rotBamba).toUpperCase(),
    reglasModificadas: Boolean(awning?.reglasModificadas),
    fabric: cleanText(awning?.fabric),
    structureEdit: normalizeStructureEdit(awning?.structureEdit),
    structureArmCount: nullableNumber(awning?.structureArmCount),
    structureNotes: cleanText(awning?.structureNotes ?? awning?.notes),
    structureNotesEdited: awning?.structureNotesEdited === true,
    fabricNotes: cleanText(awning?.fabricNotes),
    // Solo si se ha cambiado alguna: sin la clave, los cortes guardados no pasan a «corte viejo».
    ...(model === 'BAMBALINA' && normalizarBastillasBamba(awning?.bambaBastillas) ? { bambaBastillas: normalizarBastillasBamba(awning.bambaBastillas) } : {})
  };
}

export function consolidateReservation(reservation) {
  const groupedOfs = new Map();

  for (const ofBlock of reservation.ofs || []) {
    const ofKey = cleanText(ofBlock.of).toUpperCase();
    const target = groupedOfs.get(ofKey) || {
      of: ofBlock.of,
      description: ofBlock.description || '',
      materials: new Map()
    };
    if (!target.description && ofBlock.description) target.description = ofBlock.description;

    for (const material of ofBlock.materials || []) {
      const code = cleanText(material.code).toUpperCase();
      const current = target.materials.get(code) || { ...material, code, quantity: 0 };
      current.quantity = material.aggregation === 'max'
        ? roundQuantity(Math.max(current.quantity, Number(material.quantity || 0)))
        : roundQuantity(current.quantity + Number(material.quantity || 0));
      target.materials.set(code, current);
    }
    groupedOfs.set(ofKey, target);
  }

  return {
    orderCode: reservation.orderCode,
    ofs: Array.from(groupedOfs.values()).map((ofBlock) => ({
      of: ofBlock.of,
      description: ofBlock.description,
      materials: Array.from(ofBlock.materials.values()).map(({ aggregation: _aggregation, ...material }) => material)
    }))
  };
}

function normalizeOfBlock(ofBlock, index) {
  const of = cleanText(ofBlock?.of);
  if (!of) throw new Error(`La OF ${index + 1} no tiene número.`);

  const materials = Array.isArray(ofBlock?.materials) ? ofBlock.materials : [];
  const normalizedMaterials = materials.flatMap((line) => {
    const code = cleanText(line?.code || line?.codArticle || line?.articleCode).toUpperCase();
    const description = cleanText(line?.description);
    const quantity = Number(line?.quantity);

    if (!code && !description && !quantity) return [];
    if (!code) throw new Error(`Hay una línea sin artículo en la OF ${of}.`);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`La cantidad de ${code} en la OF ${of} debe ser mayor que cero.`);
    }

    return [{ code, description, quantity: roundQuantity(quantity) }];
  });

  if (normalizedMaterials.length === 0) {
    throw new Error(`La OF ${of} no tiene materiales.`);
  }

  return {
    of,
    description: cleanText(ofBlock?.description).slice(0, 120),
    materials: normalizedMaterials
  };
}

function cleanText(value) {
  return String(value ?? '').trim();
}

function numberOrDefault(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeUnits(value) {
  if (value === null || value === undefined || value === '') return 1;
  if (typeof value === 'boolean') return Number.NaN;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
}

function nullableNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeCurtainFinish(value) {
  const finish = cleanText(value).toUpperCase();
  return ['NORMAL', 'VELCRO', 'TUBO'].includes(finish) ? finish : '';
}

function normalizeCurtainSupport(model, value) {
  // Selena comparte soporte con Cortina (Iván, 22/09/2026).
  if (model !== 'CORTINA' && model !== 'SELENA') return '';
  // El soporte Elit vertical, solo en la Cortina (Iván, 26/10/2026).
  if (model === 'CORTINA' && cleanText(value).toUpperCase().includes('ELIT')) return 'SOPORTE ELIT VERTICAL';
  return cleanText(value).toUpperCase() === 'MAXISCREEM'
    ? 'MAXISCREEM'
    : 'UNIVERSAL 3 AGUJEROS';
}

function normalizeElectraFormSupport(value, variant) {
  const clean = cleanText(value).toUpperCase();
  if (String(variant || '').startsWith('CON COFRE')) {
    return clean === 'SOPORTE MAXISCREEM BOX' || clean === 'MAXISCREEM BOX'
      ? 'SOPORTE MAXISCREEM BOX'
      : '';
  }
  return normalizeElectraSupport(value);
}

function normalizeElectraMotorPower(device, value) {
  if (device !== 'MOTOR') return '';
  return normalizeElectraMotor(value);
}

import { isConfiguredCurtain, normalizeCurtainConfiguration } from './curtainConfiguration.js';

// Configurador nuevo de la Antica (16/12/2026). Vacío en los demás modelos («bajar más», en Sí).
function normalizeAnticaConfig(model, awning) {
  const isAntica = model === 'ANTICA' || model === 'CAMBIO ANTICA';
  const text = (value) => String(value || '').trim().toUpperCase();
  const support = text(awning?.anticaSupport);
  const tube = text(awning?.anticaLoadTube);
  const counterweight = text(awning?.anticaCounterweight);
  const diameter = Number(awning?.anticaTubeDiameterMm);
  return {
    anticaSupport: isAntica && anticaSupports.includes(support) ? support : '',
    anticaLoadTube: isAntica && anticaLoadTubes.includes(tube) ? tube : '',
    anticaTubeDiameterMm: isAntica && tube === 'REDONDO' && diameter > 0 ? diameter : null,
    anticaLowerMore: model === 'ANTICA' ? awning?.anticaLowerMore !== false : true,
    // Sin bamba no hay contrapeso (spec, punto 1).
    anticaCounterweight: isAntica && Number(awning?.valanceHeight) > 0 && ['SI', 'NO'].includes(counterweight) ? counterweight : ''
  };
}
