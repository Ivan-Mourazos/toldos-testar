import { normalizeFabricImage } from '../../domain/fabricImage.js';
import { normalizeCambioIrisZipColor } from '../../domain/cambioIrisRules.js';
import { useSeguimiento } from './useSeguimiento';
import { apuntarFormularioGuardado, leerFormularioGuardado } from '../formularioGuardado';
import { supportsFabricDropAdjustment } from '../../domain/fabricDropAdjustment.js';
import { isConfiguredCurtain, normalizeCurtainConfiguration } from '../../domain/curtainConfiguration.js';
import { createDefaultSolapa, normalizeSolapas } from '../../domain/solapasRules.js';
import { normalizeEmbudo } from '../../domain/embudoConfiguration.js';
import { normalizeFaldon } from '../../domain/faldonConfiguration.js';
import { normalizeStructureEdit } from '../../domain/structureEdits.js';
import { useEffect, useRef, useState } from 'react';
import type { Awning, DraftState, FabricProposal } from '../types';
import { sanitizeFabricProposals } from '../fabricProposal';
import { createAwning, storageKey, todayIso, uid } from '../constants';
import { formOptions, getModelBehavior, getModelWorkType, normalizeFabricDiagramOverride, normalizeValanceFinish } from '../../domain/modelBehavior.js';
import { resolverDelanteEnrollable, resolverTipoEnrollable } from '../../domain/enrollableOpciones.js';
import { normalizeAnticaMeasurementMode, normalizeAnticaVariant, resolveAnticaRoundEntry } from '../../domain/anticaRules.js';
import { anticaConfigFromLegacy } from '../../domain/anticaConfig.js';
import { inferHeraVariant, normalizeHeraJoin } from '../../domain/heraParameters.js';
import { electraHasCofre, normalizeElectraMotor, normalizeElectraSupport, normalizeElectraVariant } from '../../domain/electraParameters.js';
import { normalizeModelName } from '../../domain/modelNames.js';
import { defaultCambioTelaExtraCm, resolveCambioTelaExtraCm } from '../../domain/fabricJobParameters.js';
import {
  DROP_ARM_MODE_STANDARD,
  normalizeDropArmMode,
  normalizeDropArmModeForModel,
  supportsVerticalDropArm
} from '../../domain/dropArmMode.js';

const legacyStorageKeyV4 = 'toldos-testar-draft-v4';
const legacyStorageKeyV3 = 'toldos-testar-draft-v3';
const legacyStorageKeyV5 = 'toldos-testar-draft-v5';
const draftStorageKeys = [storageKey, legacyStorageKeyV5, legacyStorageKeyV4, legacyStorageKeyV3];

const sensorNames = formOptions.sensores.map((s) => s.sensor);
const wallTypeNames = formOptions.tiposPared.map((p) => p.pared);

export function defaultDraft(): DraftState {
  return {
    orderCode: '',
    customer: '',
    orderDate: todayIso(),
    technician: '',
    reviewer: '',
    fabric: '',
    sameFabric: true,
    remate: '',
    remateColor: '',
    structureColor: '',
    rotTela: '',
    rotBamba: '',
    notes: '',
    awnings: [],
    fabricProposals: [],
    confirmedFabricProposals: []
  };
}

export function sanitizeAwning(old: Record<string, unknown>): Awning {
  const base = { ...createAwning(), ...old } as Awning & Record<string, unknown>;
  const rawModel = String(old.model || base.model || '');
  base.model = normalizeModelName(rawModel);
  const isCurtainLike = base.model.includes('CORTINA') || base.model === 'ELECTRA';
  // IRIS también decide si lleva ventana (de cristal), aunque no tenga confección de cortina.
  const hasWindowChoice = isCurtainLike || base.model === 'IRIS' || base.model === 'CAMBIO IRIS';
  base.workType = old.workType === 'FABRIC_ONLY' || old.workType === 'FULL_AWNING'
    ? old.workType
    : getModelWorkType(base.model);
  if (old.machineSide === 'DERECHA') base.machineSide = 'M.F.DER';
  if (old.machineSide === 'IZQUIERDA') base.machineSide = 'M.F IZQ';
  base.reglasModificadas = typeof old.reglasModificadas === 'boolean' ? old.reglasModificadas : false;
  base.dropArmMode = normalizeDropArmModeForModel(
    base.model,
    old.dropArmMode
  ) as Awning['dropArmMode'];
  base.dropArmVerticalAllowanceCm = supportsVerticalDropArm(base.model)
    ? nullableNumber(old.dropArmVerticalAllowanceCm)
    : null;
  base.fabric = typeof old.fabric === 'string' ? old.fabric : '';
  base.height = base.model === 'HERA' ? nullableNumber(old.height) : null;
  base.submodel = base.model === 'HERA'
    ? inferHeraVariant({ model: rawModel, submodel: old.submodel, device: old.device })
    : base.model === 'ELECTRA'
      ? normalizeElectraVariant(old.submodel)
      : typeof old.submodel === 'string' ? old.submodel.toUpperCase() : '';
  base.heraJoin = base.model === 'HERA'
    ? normalizeHeraJoin(old.heraJoin) as Awning['heraJoin']
    : '';
  base.heraTopFinish = base.model === 'HERA'
    ? String(old.heraTopFinish || 'VARILLA PLANA').trim().toUpperCase()
    : '';
  base.heraBottomFinish = base.model === 'HERA'
    ? String(old.heraBottomFinish || '').trim().toUpperCase()
    : '';
  const heraInteriorFace = String(old.heraInteriorFace || '').trim().toUpperCase();
  const chainColor = String(old.heraChainColor || '').trim().toUpperCase();
  base.heraChainColor = base.model === 'HERA' && ['BLANCO', 'NEGRO'].includes(chainColor)
    ? chainColor as Awning['heraChainColor'] : '';
  base.heraInteriorFace = base.model === 'HERA' && ['DERECHO', 'REVES', 'REVÉS'].includes(heraInteriorFace)
    ? (heraInteriorFace === 'REVES' ? 'REVÉS' : heraInteriorFace) as Awning['heraInteriorFace']
    : '';
  base.hasValance = typeof old.hasValance === 'boolean'
    ? old.hasValance
    : Number(old.valanceHeight) > 0 ? true : null;
  if (base.hasValance === false) base.valanceHeight = 0;
  base.valanceCurve = typeof old.valanceCurve === 'string' ? old.valanceCurve : '';
  base.valanceFabric = typeof old.valanceFabric === 'string' ? old.valanceFabric : '';
  base.fabricImage = normalizeFabricImage(old.fabricImage);
  base.fabricDiagramOverride = normalizeFabricDiagramOverride(base.model, old.fabricDiagramOverride) as Awning['fabricDiagramOverride'];
  // Un enrollable guardado antes de poder elegirlo era nuevo con pletina (salvo el dibujo de cambio).
  base.rollerJob = base.model === 'ENROLLABLE' ? resolverTipoEnrollable(old) : '';
  base.rollerFront = base.model === 'ENROLLABLE' ? resolverDelanteEnrollable(old) : '';
  base.workshopDrawingId = typeof old.workshopDrawingId === 'string' ? old.workshopDrawingId : '';
  // Los pedidos anteriores al suplemento configurable no traen estos campos.
  Object.assign(base, sanitizeSupplement(base.fabricDiagramOverride === 'SUPLEMENTO' ? old : {}));
  base.remate = normalizeValanceFinish(base, typeof old.remate === 'string' ? old.remate : '');
  base.remateColor = base.remate === 'OTRO' && typeof old.remateColor === 'string' ? old.remateColor : '';
  base.structureColor = typeof old.structureColor === 'string' ? old.structureColor : '';
  base.rotFabric = typeof old.rotFabric === 'string' ? old.rotFabric : '';
  base.rotValance = typeof old.rotValance === 'string' ? old.rotValance : '';
  base.curtainHasWindow = hasWindowChoice && typeof old.curtainHasWindow === 'boolean' ? old.curtainHasWindow : null;
  base.irisGlassCurtain = (base.model === 'IRIS' || base.model === 'CAMBIO IRIS') && old.irisGlassCurtain === true;
  base.cambioIrisNewZip = old.cambioIrisNewZip !== false;
  base.cambioIrisZipColor = base.model === 'CAMBIO IRIS' ? normalizeCambioIrisZipColor(old.cambioIrisZipColor) as Awning['cambioIrisZipColor'] : '';
  base.curtainFinish = isCurtainLike && ['NORMAL', 'VELCRO', 'TUBO'].includes(String(old.curtainFinish).toUpperCase())
    ? old.curtainFinish as Awning['curtainFinish']
    : '';
  Object.assign(base, normalizeCurtainConfiguration({ ...old, model: base.model }));
  if (isConfiguredCurtain(base) && base.curtainFinish === 'TUBO') base.curtainFinish = 'NORMAL';
  base.curtainSupport = old.curtainSupport === 'MAXISCREEM'
    ? 'MAXISCREEM'
    : base.model === 'CORTINA' && old.curtainSupport === 'SOPORTE ELIT VERTICAL' ? 'SOPORTE ELIT VERTICAL'
    : base.model === 'CORTINA' ? 'UNIVERSAL 3 AGUJEROS' : '';
  base.electraSupport = base.model === 'ELECTRA'
    ? normalizeElectraFormSupport(old.electraSupport, base.submodel)
    : '';
  base.motorPower = base.model === 'ELECTRA'
    ? normalizeElectraMotorPower(base.device, old.motorPower)
    : typeof old.motorPower === 'string' ? old.motorPower : '';
  base.curtainWindowExit = isCurtainLike ? nullableNumber(old.curtainWindowExit) : null;
  base.curtainWindowCorner = isCurtainLike ? nullableNumber(old.curtainWindowCorner) : null;
  // El Iris y el Cambio Iris también tienen ventana: sin esto, al reabrir el borrador perdían su alto y su posición.
  base.curtainWindowFloorHeight = hasWindowChoice ? nullableNumber(old.curtainWindowFloorHeight) : null;
  base.curtainWindowHeight = hasWindowChoice ? nullableNumber(old.curtainWindowHeight) : null;
  base.curtainWindowToTop = base.model === 'CAMBIO IRIS' && base.curtainHasWindow === true && !base.irisGlassCurtain && old.curtainWindowToTop === true;
  base.curtainFabricDeductionCm = Number.isFinite(Number(old.curtainFabricDeductionCm))
    ? Number(old.curtainFabricDeductionCm)
    : null;
  base.curtainSkipBottomDeduction = base.model === 'CORTINA' && old.curtainSkipBottomDeduction === true;
  base.curtainTopFinish = base.model === 'CAMBIO CORTINA'
    ? old.curtainTopFinish === 'REMACHADO' ? 'REMACHADO' : 'VARILLA'
    : '';
  base.sideFinish = old.sideFinish === 'AL CORTE' ? 'AL CORTE' : 'BASTILLA';
  base.bastilla = base.model === 'SOLAPAS' && old.bastilla === true;
  base.embudo = base.model === 'EMBUDO' ? normalizeEmbudo(old.embudo) : undefined;
  base.faldon = base.model.startsWith('FALDON ')
    ? normalizeFaldon({ ...base.faldon, tipo: base.model === 'FALDON FRONTAL' ? 'FRONTAL' : 'LATERAL' }) as Awning['faldon']
    : undefined;
  base.solapas = base.model === 'SOLAPAS'
    ? (Array.isArray(old.solapas) && old.solapas.length > 0 ? normalizeSolapas(old.solapas) : [createDefaultSolapa(0)])
    : [];
  base.curtainFabricWidthDiscountCm = nullableNumber(old.curtainFabricWidthDiscountCm);
  base.curtainRollTubeDiscountCm = nullableNumber(old.curtainRollTubeDiscountCm);
  base.curtainLoadProfileDiscountCm = nullableNumber(old.curtainLoadProfileDiscountCm);
  base.boxMinimumLineCm = nullableNumber(old.boxMinimumLineCm);
  base.boxProfileDiscountCm = nullableNumber(old.boxProfileDiscountCm);
  base.boxRollDiscountCm = nullableNumber(old.boxRollDiscountCm);
  base.boxFabricWidthDiscountCm = nullableNumber(old.boxFabricWidthDiscountCm);
  base.boxProtectorDiscountCm = nullableNumber(old.boxProtectorDiscountCm);
  base.xacMinimumLineCm = nullableNumber(old.xacMinimumLineCm);
  base.xacFabricWidthDiscountCm = nullableNumber(old.xacFabricWidthDiscountCm);
  base.xacRollDiscountCm = nullableNumber(old.xacRollDiscountCm);
  base.xacLoadBarDiscountCm = nullableNumber(old.xacLoadBarDiscountCm);
  base.pointFabricWidthDiscountCm = nullableNumber(old.pointFabricWidthDiscountCm);
  base.pointRollDiscountCm = nullableNumber(old.pointRollDiscountCm);
  base.pointLoadBarDiscountCm = nullableNumber(old.pointLoadBarDiscountCm);
  base.pointFabricDropMultiplier = nullableNumber(old.pointFabricDropMultiplier);
  base.pointFabricDropAllowanceCm = nullableNumber(old.pointFabricDropAllowanceCm);
  base.monoblockMinimumLineCm = nullableNumber(old.monoblockMinimumLineCm);
  base.monoblockMaximumLineCm = nullableNumber(old.monoblockMaximumLineCm);
  base.monoblockSupportCount = nullableNumber(old.monoblockSupportCount);
  base.monoblockFabricWidthDiscountCm = nullableNumber(old.monoblockFabricWidthDiscountCm);
  base.monoblockRollDiscountCm = nullableNumber(old.monoblockRollDiscountCm);
  base.monoblockLoadBarDiscountCm = nullableNumber(old.monoblockLoadBarDiscountCm);
  base.monoblockSquareBarDiscountCm = nullableNumber(old.monoblockSquareBarDiscountCm);
  base.monoblockFabricDropAllowanceCm = nullableNumber(old.monoblockFabricDropAllowanceCm);
  base.maxisFabricWidthDiscountCm = nullableNumber(old.maxisFabricWidthDiscountCm);
  base.maxisRollDiscountCm = nullableNumber(old.maxisRollDiscountCm);
  base.maxisLoadBarDiscountCm = nullableNumber(old.maxisLoadBarDiscountCm);
  base.maxisBoxProfileDiscountCm = nullableNumber(old.maxisBoxProfileDiscountCm);
  base.maxisFabricDropAllowanceCm = nullableNumber(old.maxisFabricDropAllowanceCm);
  base.electraFabricWidthDiscountCm = nullableNumber(old.electraFabricWidthDiscountCm);
  base.electraRollDiscountCm = nullableNumber(old.electraRollDiscountCm);
  base.electraLoadBarDiscountCm = nullableNumber(old.electraLoadBarDiscountCm);
  base.electraBoxProfileDiscountCm = nullableNumber(old.electraBoxProfileDiscountCm);
  base.electraGuideDiscountCm = nullableNumber(old.electraGuideDiscountCm);
  base.electraFabricDropAllowanceCm = nullableNumber(old.electraFabricDropAllowanceCm);
  base.ambarFabricWidthDiscountCm = nullableNumber(old.ambarFabricWidthDiscountCm);
  base.ambarRollDiscountCm = nullableNumber(old.ambarRollDiscountCm);
  base.ambarProfileDiscountCm = nullableNumber(old.ambarProfileDiscountCm);
  base.ambarFabricDropMultiplier = nullableNumber(old.ambarFabricDropMultiplier);
  base.ambarFabricDropAllowanceCm = nullableNumber(old.ambarFabricDropAllowanceCm);
  base.agataMinimumLineCm = nullableNumber(old.agataMinimumLineCm);
  base.agataSupportCount = nullableNumber(old.agataSupportCount);
  base.agataFabricWidthDiscountCm = nullableNumber(old.agataFabricWidthDiscountCm);
  base.agataRollDiscountCm = nullableNumber(old.agataRollDiscountCm);
  base.agataFabricDropAllowanceCm = nullableNumber(old.agataFabricDropAllowanceCm);
  base.fabricJobWidthAdjustmentCm = nullableNumber(old.fabricJobWidthAdjustmentCm);
  base.fabricJobDropAllowanceCm = nullableNumber(old.fabricJobDropAllowanceCm);
  base.fabricJobValanceExtraCm = nullableNumber(old.fabricJobValanceExtraCm);
  base.anticaVariant = normalizeAnticaVariant(old.anticaVariant);
  base.anticaMeasurementMode = base.model === 'CAMBIO ANTICA' && resolveAnticaRoundEntry(base.anticaVariant)
    ? normalizeAnticaMeasurementMode(old.anticaMeasurementMode, base.anticaVariant) as Awning['anticaMeasurementMode']
    : '';
  base.anticaSupportHeight = nullableNumber(old.anticaSupportHeight);
  base.anticaSupport = old.anticaSupport === '3 AGUJEROS' || old.anticaSupport === 'OTRO' ? old.anticaSupport : '';
  base.anticaLoadTube = ['50X30', '30X10', 'REDONDO'].includes(String(old.anticaLoadTube)) ? old.anticaLoadTube as Awning['anticaLoadTube'] : '';
  base.anticaTubeDiameterMm = base.anticaLoadTube === 'REDONDO' ? nullableNumber(old.anticaTubeDiameterMm) : null;
  base.anticaLowerMore = old.anticaLowerMore !== false;
  base.anticaCounterweight = Number(old.valanceHeight) > 0 && (old.anticaCounterweight === 'SI' || old.anticaCounterweight === 'NO') ? old.anticaCounterweight : '';
  base.cambioAnticaExtraCm = nullableNumber(old.cambioAnticaExtraCm);
  base.fabricDropAdjustmentCm = supportsFabricDropAdjustment(base.model) ? nullableNumber(old.fabricDropAdjustmentCm) ?? 0 : 0;
  base.cambioTelaExtraCm = base.model === 'CAMBIO TELA' || base.model === 'CAMBIO IRIS' ? resolveCambioTelaExtraCm(old) : null;
  base.looseSide = old.looseSide === 'IZQUIERDO' || old.looseSide === 'DERECHO' ? old.looseSide : '';
  base.structureEdit = normalizeStructureEdit(old.structureEdit) as Awning['structureEdit'];
  base.structureArmCount = nullableNumber(old.structureArmCount);
  base.structureNotesEdited = old.structureNotesEdited === true;
  base.structureNotes = typeof old.structureNotes === 'string'
    ? old.structureNotes
    : typeof old.notes === 'string' ? old.notes : '';
  base.fabricNotes = typeof old.fabricNotes === 'string' ? old.fabricNotes : '';
  delete base.valance;
  delete base.calculationModelOverride;
  delete base.supportSystemOverride;
  delete base.minimumLineOverride;
  delete base.overrideReason;
  delete base.notes;

  // Un borrador viejo puede traer valores que ya no existen en las listas actuales
  // (p.ej. sensor "VIENTO" o crankHeight 165): sin este saneo, el select queda en
  // blanco pero el valor viejo se sigue enviando al cálculo, generando referencias
  // inexistentes como MANIVE...165C.
  if (!sensorNames.includes(base.sensor)) base.sensor = '';
  if (!wallTypeNames.includes(base.wallType)) base.wallType = '';
  if (!formOptions.colocaciones.includes(base.placement)) base.placement = '';
  if (!formOptions.localizacionesMaquina.includes(base.machineSide)) base.machineSide = '';
  if (base.crankHeight !== null && !formOptions.alturasManivela.includes(base.crankHeight)) base.crankHeight = null;
  const tubeOptions = getModelBehavior(base.model).tubeOptions || [];
  if (tubeOptions.length > 0 && !tubeOptions.includes(base.tubeLoad)) base.tubeLoad = '';
  const supportOptions = getModelBehavior(base.model).supportOptions || [];
  if (!supportOptions.includes(base.supportSystem)) base.supportSystem = supportOptions[0] || '';

  // Antica: al abrir en el formulario (Editar, reutilizar o borrador), la configuración
  // antigua pasa al configurador nuevo con lo que se deduce; lo demás se pide.
  return anticaConfigFromLegacy(base) as Awning;
}

export function migrateLegacyDraft(saved: Record<string, unknown> | null): DraftState | null {
  if (!saved) return null;
  const fallback = defaultDraft();
  const awnings = Array.isArray(saved.awnings) ? (saved.awnings as Record<string, unknown>[]) : [];
  return {
    ...fallback,
    corteLona: (saved.corteLona as DraftState['corteLona']) || null,
    orderCode: (saved.orderCode as string) || fallback.orderCode,
    customer: (saved.customer as string) || fallback.customer,
    orderDate: (saved.orderDate as string) || fallback.orderDate,
    technician: (saved.technician as string) || fallback.technician,
    reviewer: (saved.reviewer as string) || fallback.reviewer,
    fabric: (saved.fabric as string) || fallback.fabric,
    sameFabric: typeof saved.sameFabric === 'boolean' ? saved.sameFabric : fallback.sameFabric,
    remate: (saved.remate as string) || fallback.remate,
    remateColor: (saved.remateColor as string) || fallback.remateColor,
    structureColor: (saved.structureColor as string) || fallback.structureColor,
    rotTela: (saved.rotTela as string) || fallback.rotTela,
    rotBamba: (saved.rotBamba as string) || fallback.rotBamba,
    notes: collectFabricOrderNotes(saved.notes),
    fabricProposals: sanitizeFabricProposals(saved.fabricProposals),
    confirmedFabricProposals: Array.isArray(saved.confirmedFabricProposals)
      ? saved.confirmedFabricProposals.filter((index): index is number => Number.isInteger(index) && Number(index) >= 0) : [],
    awnings: awnings.length
      ? awnings.map((awning) => {
        const sanitized = sanitizeAwning(awning);
        return {
          ...sanitized,
          id: (awning.id as string) || uid(),
          valanceCurve: sanitized.valanceCurve || (saved.curvaBamba as string) || '',
          valanceFabric: sanitized.valanceFabric || (saved.bambaDistinta ? (saved.telaBamba as string) || '' : ''),
          remate: sanitized.remate || (saved.remate as string) || '',
          remateColor: sanitized.remateColor || (saved.remateColor as string) || '',
          structureColor: sanitized.structureColor || (saved.structureColor as string) || '',
          rotFabric: sanitized.rotFabric || (saved.rotTela as string) || '',
          rotValance: sanitized.rotValance || (saved.rotBamba as string) || ''
        };
      })
      : fallback.awnings
  };
}

// Sujeción y bastillas del suplemento. Fuera de ese diagrama no aplican, así que
// se devuelven vacías en vez de arrastrar valores de otra configuración.
function sanitizeSupplement(source: Record<string, unknown>) {
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  const measure = (value: unknown) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const fastening = text(source.supplementFastening).toUpperCase();
  const bottomFinish = text(source.supplementBottomFinish).toUpperCase();
  return {
    supplementFastening: fastening,
    supplementFasteningOther: fastening === 'OTRO' ? text(source.supplementFasteningOther) : '',
    // El paso separa broches. Con velcro o con otra sujeción no aplica.
    supplementFasteningPitchCm: fastening === 'BROCHES' ? measure(source.supplementFasteningPitchCm) : null,
    supplementWaveOverlapCm: measure(source.supplementWaveOverlapCm),
    supplementJoinHemCm: measure(source.supplementJoinHemCm),
    supplementSideHemCm: measure(source.supplementSideHemCm),
    supplementBottomHemCm: measure(source.supplementBottomHemCm),
    supplementBottomFinish: bottomFinish,
    supplementBottomFinishOther: bottomFinish === 'OTRO' ? text(source.supplementBottomFinishOther) : ''
  };
}

function clearStoredDrafts() {
  if (typeof localStorage === 'undefined') return;
  try { [...draftStorageKeys, claveBorradorAbierto].forEach((key) => localStorage.removeItem(key)); } catch { /* El formulario puede usarse sin almacenamiento. */ }
}

// Pedido abierto solo para mirarlo: el borrador de un compañero (Iván, 26/10/2026) o, desde el 30/12/2026, cualquiera, venga
// de RPS, de Pedidos o de elegir un modelo. Se apunta el formulario tal como quedó al abrirlo; si nadie lo toca, no se
// queda en este navegador: se vuelve a traer cuando haga falta. Con cualquier cambio deja de coincidir y se conserva.
const claveBorradorAbierto = `${storageKey}:borrador-abierto`;

/** true si el formulario que quedó en el navegador es un pedido que se abrió y nadie tocó. */
function guardadoSinTocar(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const huella = localStorage.getItem(claveBorradorAbierto);
    return Boolean(huella) && huella === localStorage.getItem(storageKey);
  } catch { return false; }
}

export function readStoredDraft(): DraftState {
  if (guardadoSinTocar()) {
    clearStoredDrafts();
    return defaultDraft();
  }
  try {
    if (typeof localStorage !== 'undefined') {
      for (const key of draftStorageKeys) {
        const saved = localStorage.getItem(key);
        if (!saved) continue;
        try {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return migrateLegacyDraft(parsed) ?? defaultDraft();
        } catch { /* Se prueba la siguiente versión si esta está dañada. */ }
      }
    }
  } catch { /* El formulario puede usarse sin almacenamiento. */ }
  return defaultDraft();
}

// Cuándo cambió por última vez el formulario guardado en este navegador (Iván, 22/10/2026: al entrar le salía un
// pedido de un compañero del 02/10 que había abierto un día para mirarlo). Solo se apunta si el formulario cambia de
// verdad: al abrir la web se vuelve a escribir (ya normalizado) y eso no es tocarlo (`alAbrir`).
const claveUltimoCambio = `${storageKey}:ultimo-cambio`;

export function leerUltimoCambio(): string | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(claveUltimoCambio); } catch { return null; }
}

/** true si el formulario tiene un pedido que no se ha tocado hoy (o no se sabe cuándo): hay que preguntar. */
export function formularioDeOtroDia(draft: Pick<DraftState, 'orderCode' | 'customer' | 'fabric' | 'awnings'>, ultimoCambio: string | null, hoy: string): boolean {
  const conDatos = Boolean(draft.orderCode.trim() || draft.customer.trim() || draft.fabric
    || draft.awnings.some((awning) => awning.model || awning.of || awning.width || awning.projection));
  if (!conDatos) return false;
  if (!ultimoCambio) return true;
  const d = new Date(ultimoCambio);
  const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return dia !== hoy;
}

export function writeStoredDraft(draft: DraftState, { alAbrir = false }: { alAbrir?: boolean } = {}): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const texto = JSON.stringify(draft);
    if (localStorage.getItem(storageKey) === texto) return;
    localStorage.setItem(storageKey, texto);
    if (!alAbrir) localStorage.setItem(claveUltimoCambio, new Date().toISOString());
  } catch { /* No impide editar ni guardar para revisión. */ }
}

export function useDraft() {
  const [initialDraft] = useState(readStoredDraft);
  const [orderCode, setOrderCode] = useState(initialDraft.orderCode);
  const [customer, setCustomer] = useState(initialDraft.customer);
  const [orderDate, setOrderDate] = useState(initialDraft.orderDate);
  const [technician, setTechnician] = useState(initialDraft.technician);
  const [reviewer, setReviewer] = useState(initialDraft.reviewer);
  const [fabric, setFabric] = useState(initialDraft.fabric);
  const [sameFabric, setSameFabric] = useState(initialDraft.sameFabric);
  const [remate, setRemate] = useState(initialDraft.remate);
  const [remateColor, setRemateColor] = useState(initialDraft.remateColor);
  const [structureColor, setStructureColor] = useState(initialDraft.structureColor);
  const [rotTela, setRotTela] = useState(initialDraft.rotTela);
  const [rotBamba, setRotBamba] = useState(initialDraft.rotBamba);
  const [notes, setNotes] = useState(initialDraft.notes);
  const [corteLona, setCorteLona] = useState<DraftState['corteLona']>(initialDraft.corteLona || null);
  const [awnings, setAwnings] = useState<Awning[]>(initialDraft.awnings);
  const [fabricProposals, setFabricProposals] = useState<FabricProposal[]>(initialDraft.fabricProposals ?? []);
  const [confirmedFabricProposals, setConfirmedFabricProposals] = useState<number[]>(initialDraft.confirmedFabricProposals ?? []);

  const abierto = useRef(false);
  // Lo que hay es un borrador del servidor abierto desde Pedidos.
  const desdeBorrador = useRef(false);
  const desdePedido = useRef(false);
  const formularioGuardado = useRef(leerFormularioGuardado('toldos'));
  const contenido: DraftState = { orderCode, customer, orderDate, technician, reviewer, fabric, sameFabric, remate, remateColor, structureColor, rotTela, rotBamba, notes, awnings, fabricProposals, confirmedFabricProposals, corteLona };
  const seguimiento = useSeguimiento(contenido);
  /** Nadie ha cambiado nada desde que se cargó, o es lo último que se guardó. */
  const sinTocar = () => seguimiento.sinTocar() || JSON.stringify(contenido) === formularioGuardado.current;
  useEffect(() => {
    const formulario = { orderCode, customer, orderDate, technician, reviewer, fabric, sameFabric, remate, remateColor, structureColor, rotTela, rotBamba, notes, awnings, fabricProposals, confirmedFabricProposals, corteLona };
    writeStoredDraft(formulario, { alAbrir: !abierto.current });
    abierto.current = true;
    if (desdePedido.current) { formularioGuardado.current = apuntarFormularioGuardado('toldos', JSON.stringify(formulario)); desdePedido.current = false; }
    if (seguimiento.recienCargado()) {
      try { localStorage.setItem(claveBorradorAbierto, localStorage.getItem(storageKey) ?? ''); } catch { /* Sin almacenamiento no hay nada que se quede. */ }
    }
  }, [orderCode, customer, orderDate, technician, reviewer, fabric, sameFabric, remate, remateColor, structureColor, rotTela, rotBamba, notes, awnings, fabricProposals, confirmedFabricProposals, corteLona, seguimiento]);

  function confirmFabricProposal(index: number) {
    setConfirmedFabricProposals((current) => current.includes(index) ? current : [...current, index]);
  }

  function updateAwning(id: string, patch: Partial<Awning>) {
    setAwnings((current) =>
      current.map((awning) => {
        if (awning.id !== id) return awning;
        const next = { ...awning, ...patch };
        if (patch.model && patch.model !== awning.model) {
          return switchAwningModel(awning, patch.model, patch.armCount);
        }
        return next;
      })
    );
  }

  function addAwning(workType: Awning['workType'] = 'FULL_AWNING', model = '') {
    setAwnings((current) => {
      const fresh = createAwning(workType);
      return [...current, model ? switchAwningModel(fresh, model) : fresh];
    });
  }

  function duplicateAwning(id: string, patch?: Pick<Awning, 'faldon'>) {
    setAwnings((current) => {
      const source = current.find((awning) => awning.id === id);
      if (!source) return current;
      const sourceUnits = Math.max(1, Number(source.units) || 1);
      const clone = {
        ...source,
        letra: undefined,
        id: uid(),
        units: 1,
        of: sourceUnits > 1 ? source.of : '',
        structureNotes: '',
        structureNotesEdited: false,
        fabricNotes: ''
      };
      if (patch?.faldon) return [...current, { ...clone, ...patch, of: source.of }];
      if (sourceUnits === 1) return [...current, clone];
      return [
        ...current.map((awning) => awning.id === id ? { ...awning, units: sourceUnits - 1 } : awning),
        clone
      ];
    });
  }

  function removeAwning(id: string) {
    setAwnings((current) => current.filter((awning) => awning.id !== id));
  }

  function reuseOrder(entry: DraftState) {
    loadOrder(buildReusableDraft(entry));
  }

  function loadOrder(entry: DraftState, { borrador = false, guardado = false }: { borrador?: boolean; guardado?: boolean } = {}) {
    desdePedido.current = guardado;
    formularioGuardado.current = apuntarFormularioGuardado('toldos', null);
    desdeBorrador.current = borrador;
    seguimiento.alCargar();
    setCorteLona(entry.corteLona || null);
    const fallback = defaultDraft();
    setOrderCode(entry.orderCode);
    setCustomer(entry.customer);
    setOrderDate(entry.orderDate || fallback.orderDate);
    setTechnician(entry.technician || '');
    setReviewer(entry.reviewer || '');
    setFabric(entry.fabric || '');
    setSameFabric(typeof entry.sameFabric === 'boolean' ? entry.sameFabric : fallback.sameFabric);
    setRemate(entry.remate || fallback.remate);
    setRemateColor(entry.remateColor || '');
    setStructureColor(entry.structureColor || fallback.structureColor);
    setRotTela(entry.rotTela || fallback.rotTela);
    setRotBamba(entry.rotBamba || fallback.rotBamba);
    setNotes(collectFabricOrderNotes(entry.notes));
    setFabricProposals(sanitizeFabricProposals(entry.fabricProposals));
    setConfirmedFabricProposals(entry.confirmedFabricProposals ?? []);
    setAwnings(entry.awnings.length
      ? withUniqueIds(entry.awnings.map((awning) => ({ ...sanitizeAwning(awning as unknown as Record<string, unknown>), id: awning.id })))
      : []);
  }

  /** Vuelve a poner lo que se acaba de limpiar («Deshacer»): es trabajo de alguien, no un pedido recién abierto. */
  function restaurar(anterior: DraftState) {
    loadOrder(anterior);
    seguimiento.marcarTocado();
  }

  function resetDraft() {
    desdeBorrador.current = false;
    seguimiento.marcarTocado();
    setCorteLona(null);
    const clean = defaultDraft();
    clearStoredDrafts();
    setOrderCode(clean.orderCode);
    setCustomer(clean.customer);
    setOrderDate(clean.orderDate);
    setTechnician(clean.technician);
    setReviewer(clean.reviewer);
    setFabric(clean.fabric);
    setSameFabric(clean.sameFabric);
    setRemate(clean.remate);
    setRemateColor(clean.remateColor);
    setStructureColor(clean.structureColor);
    setRotTela(clean.rotTela);
    setRotBamba(clean.rotBamba);
    setNotes(clean.notes);
    setAwnings(clean.awnings);
    setFabricProposals([]);
    setConfirmedFabricProposals([]);
  }

  return {
    orderCode, setOrderCode,
    corteLona, setCorteLona,
    customer, setCustomer,
    orderDate, setOrderDate,
    technician, setTechnician,
    reviewer, setReviewer,
    fabric, setFabric,
    sameFabric, setSameFabric,
    remate, setRemate,
    remateColor, setRemateColor,
    structureColor, setStructureColor,
    rotTela, setRotTela,
    rotBamba, setRotBamba,
    notes, setNotes,
    awnings,
    fabricProposals,
    confirmedFabricProposals,
    confirmFabricProposal,
    updateAwning,
    addAwning,
    duplicateAwning,
    removeAwning,
    reuseOrder,
    loadOrder,
    resetDraft,
    contenido,
    restaurar,
    sinTocar,
    /** Un borrador del servidor abierto para mirarlo, sin ningún cambio. */
    borradorSinTocar: () => desdeBorrador.current && seguimiento.sinTocar(),
    alCargar: seguimiento.alCargar,
    alInteractuar: seguimiento.alInteractuar,
    hayCambiosSinGuardar: () => !sinTocar()
  };
}

// Un id vacío o repetido hace que editar un toldo cambie también el otro y que los
// avisos se repartan mal: cada toldo cargado lleva el suyo.
function withUniqueIds<T extends { id?: string }>(awnings: T[]): T[] {
  const seen = new Set<string>();
  return awnings.map((awning) => {
    const id = awning.id && !seen.has(awning.id) ? awning.id : uid();
    seen.add(id);
    return id === awning.id ? awning : { ...awning, id };
  });
}

export function buildReusableDraft(entry: DraftState): DraftState {
  return {
    ...entry,
    notes: collectFabricOrderNotes(entry.notes),
    awnings: withUniqueIds(entry.awnings.map((awning) => ({
      ...sanitizeAwning(awning as unknown as Record<string, unknown>),
      id: awning.id
    })))
  };
}

function collectFabricOrderNotes(orderNotes: unknown) {
  // Los pedidos antiguos conservan lo ya mezclado; las notas por toldo siguen en su campo.
  return typeof orderNotes === 'string' ? orderNotes : '';
}

export function switchAwningModel(awning: Awning, model: string, armCount?: number | null): Awning {
  const fresh = createAwning(getModelWorkType(model));
  const isElectra = model === 'ELECTRA';
  const isCurtain = model.includes('CORTINA') || isElectra;
  const hasWindowChoice = isCurtain || model === 'IRIS' || model === 'CAMBIO IRIS';
  const isCurtainStructure = model.includes('CORTINA') || model === 'SELENA';
  const isBox = model === 'PERLA BOX' || model === 'CORAL BOX' || model === 'CUARZO BOX';
  const isXacobeo = model === 'XACOBEO';
  const isPuntoRecto = model === 'PUNTO RECTO';
  const isMonoblock350 = model === 'MONOBLOCK 350';
  const isMaxiscreem = model === 'MAXISCREEM';
  const isAntica = model === 'ANTICA' || model === 'CAMBIO ANTICA';
  const isHera = model === 'HERA';
  const isDropArmModel = supportsVerticalDropArm(model);
  const keepDropArmMode = isDropArmModel && supportsVerticalDropArm(awning.model);
  const supportsValance = (getModelBehavior(model).dimensions || []).includes('valanceHeight');
  return {
    ...fresh,
    structureEdit: awning.structureEdit,
    structureArmCount: null,
    id: awning.id,
    letra: awning.letra,
    of: awning.of,
    model,
    units: awning.units,
    width: awning.width,
    projection: awning.projection,
    dropArmMode: isDropArmModel
      ? keepDropArmMode ? normalizeDropArmMode(awning.dropArmMode) as Awning['dropArmMode'] : DROP_ARM_MODE_STANDARD
      : DROP_ARM_MODE_STANDARD,
    dropArmVerticalAllowanceCm: null,
    height: isHera ? awning.height : null,
    heraJoin: isHera ? awning.heraJoin : '',
    heraTopFinish: isHera ? (awning.heraTopFinish || 'VARILLA PLANA') : '',
    heraBottomFinish: isHera ? awning.heraBottomFinish : '',
    heraChainColor: isHera ? awning.heraChainColor : '',
    heraInteriorFace: isHera ? awning.heraInteriorFace : '',
    hasValance: model === 'BAMBALINA' ? true : supportsValance ? awning.hasValance : null,
    valanceHeight: supportsValance ? awning.valanceHeight : null,
    valanceCurve: supportsValance ? awning.valanceCurve : '',
    valanceFabric: supportsValance ? awning.valanceFabric : '',
    fabricDiagramOverride: normalizeFabricDiagramOverride(model, awning.fabricDiagramOverride) as Awning['fabricDiagramOverride'],
    rollerJob: model === 'ENROLLABLE' ? (awning.rollerJob ?? '') : '',
    rollerFront: model === 'ENROLLABLE' ? (awning.rollerFront ?? '') : '',
    // Un dibujo del taller es de su modelo.
    workshopDrawingId: '',
    ...sanitizeSupplement(normalizeFabricDiagramOverride(model, awning.fabricDiagramOverride) === 'SUPLEMENTO' ? awning : {}),
    remate: normalizeValanceFinish({ model, valanceHeight: supportsValance ? awning.valanceHeight : 0 }, awning.remate),
    remateColor: normalizeValanceFinish({ model, valanceHeight: supportsValance ? awning.valanceHeight : 0 }, awning.remate) === 'OTRO' ? awning.remateColor : '',
    structureColor: getModelWorkType(model) === 'FULL_AWNING' ? awning.structureColor : '',
    rotFabric: awning.rotFabric,
    rotValance: supportsValance ? awning.rotValance : '',
    armCount: armCount ?? null,
    placement: awning.placement,
    curtainHasWindow: hasWindowChoice ? awning.curtainHasWindow : null,
    curtainFinish: isCurtain ? awning.curtainFinish : '',
    ...normalizeCurtainConfiguration({ ...awning, model }),
    curtainSupport: model === 'CORTINA' ? (awning.curtainSupport || 'UNIVERSAL 3 AGUJEROS') : '',
    electraSupport: '',
    curtainWindowExit: isCurtain ? awning.curtainWindowExit : null,
    curtainWindowCorner: isCurtain ? awning.curtainWindowCorner : null,
    curtainWindowFloorHeight: hasWindowChoice ? awning.curtainWindowFloorHeight : null,
    curtainWindowHeight: hasWindowChoice ? awning.curtainWindowHeight : null,
    curtainWindowToTop: model === 'CAMBIO IRIS' && awning.curtainHasWindow === true && !awning.irisGlassCurtain && awning.curtainWindowToTop === true,
    curtainFabricDeductionCm: isCurtainStructure ? awning.curtainFabricDeductionCm : null,
    curtainSkipBottomDeduction: model === 'CORTINA' ? Boolean(awning.curtainSkipBottomDeduction) : false,
    curtainTopFinish: model === 'CAMBIO CORTINA' ? (awning.curtainTopFinish || 'VARILLA') : '',
    bastilla: model === 'SOLAPAS' ? Boolean(awning.bastilla) : false,
    embudo: model === 'EMBUDO' ? normalizeEmbudo(awning.embudo) : undefined,
    faldon: model.startsWith('FALDON ') ? normalizeFaldon({
      ...(model === 'FALDON LATERAL' && model !== awning.model ? { encuentroTubo: 'ESTANDAR' } : {}),
      ...(model === awning.model ? awning.faldon : undefined), tipo: model === 'FALDON FRONTAL' ? 'FRONTAL' : 'LATERAL'
    }) as Awning['faldon'] : undefined,
    solapas: model === 'SOLAPAS'
      ? (Array.isArray(awning.solapas) && awning.solapas.length > 0 ? normalizeSolapas(awning.solapas) : [createDefaultSolapa(0)])
      : [],
    curtainFabricWidthDiscountCm: isCurtainStructure ? awning.curtainFabricWidthDiscountCm : null,
    curtainRollTubeDiscountCm: isCurtainStructure ? awning.curtainRollTubeDiscountCm : null,
    curtainLoadProfileDiscountCm: isCurtainStructure ? awning.curtainLoadProfileDiscountCm : null,
    boxMinimumLineCm: isBox ? awning.boxMinimumLineCm : null,
    boxProfileDiscountCm: isBox ? awning.boxProfileDiscountCm : null,
    boxRollDiscountCm: isBox ? awning.boxRollDiscountCm : null,
    boxFabricWidthDiscountCm: isBox ? awning.boxFabricWidthDiscountCm : null,
    boxProtectorDiscountCm: isBox ? awning.boxProtectorDiscountCm : null,
    xacMinimumLineCm: isXacobeo ? awning.xacMinimumLineCm : null,
    xacFabricWidthDiscountCm: isXacobeo ? awning.xacFabricWidthDiscountCm : null,
    xacRollDiscountCm: isXacobeo ? awning.xacRollDiscountCm : null,
    xacLoadBarDiscountCm: isXacobeo ? awning.xacLoadBarDiscountCm : null,
    pointFabricWidthDiscountCm: isPuntoRecto ? awning.pointFabricWidthDiscountCm : null,
    pointRollDiscountCm: isPuntoRecto ? awning.pointRollDiscountCm : null,
    pointLoadBarDiscountCm: isPuntoRecto ? awning.pointLoadBarDiscountCm : null,
    pointFabricDropMultiplier: isPuntoRecto ? awning.pointFabricDropMultiplier : null,
    pointFabricDropAllowanceCm: isPuntoRecto ? awning.pointFabricDropAllowanceCm : null,
    monoblockMinimumLineCm: isMonoblock350 ? awning.monoblockMinimumLineCm : null,
    monoblockMaximumLineCm: isMonoblock350 ? awning.monoblockMaximumLineCm : null,
    monoblockSupportCount: isMonoblock350 ? awning.monoblockSupportCount : null,
    monoblockFabricWidthDiscountCm: isMonoblock350 ? awning.monoblockFabricWidthDiscountCm : null,
    monoblockRollDiscountCm: isMonoblock350 ? awning.monoblockRollDiscountCm : null,
    monoblockLoadBarDiscountCm: isMonoblock350 ? awning.monoblockLoadBarDiscountCm : null,
    monoblockSquareBarDiscountCm: isMonoblock350 ? awning.monoblockSquareBarDiscountCm : null,
    monoblockFabricDropAllowanceCm: isMonoblock350 ? awning.monoblockFabricDropAllowanceCm : null,
    maxisFabricWidthDiscountCm: isMaxiscreem ? awning.maxisFabricWidthDiscountCm : null,
    maxisRollDiscountCm: isMaxiscreem ? awning.maxisRollDiscountCm : null,
    maxisLoadBarDiscountCm: isMaxiscreem ? awning.maxisLoadBarDiscountCm : null,
    maxisBoxProfileDiscountCm: isMaxiscreem ? awning.maxisBoxProfileDiscountCm : null,
    maxisFabricDropAllowanceCm: isMaxiscreem ? awning.maxisFabricDropAllowanceCm : null,
    electraFabricWidthDiscountCm: isElectra ? awning.electraFabricWidthDiscountCm : null,
    electraRollDiscountCm: isElectra ? awning.electraRollDiscountCm : null,
    electraLoadBarDiscountCm: isElectra ? awning.electraLoadBarDiscountCm : null,
    electraBoxProfileDiscountCm: isElectra ? awning.electraBoxProfileDiscountCm : null,
    electraGuideDiscountCm: isElectra ? awning.electraGuideDiscountCm : null,
    electraFabricDropAllowanceCm: isElectra ? awning.electraFabricDropAllowanceCm : null,
    anticaVariant: isAntica ? awning.anticaVariant : '',
    anticaMeasurementMode: model === 'CAMBIO ANTICA' && resolveAnticaRoundEntry(awning.anticaVariant)
      ? awning.model === 'CAMBIO ANTICA'
        ? normalizeAnticaMeasurementMode(awning.anticaMeasurementMode, awning.anticaVariant) as Awning['anticaMeasurementMode']
        : 'BASE'
      : '',
    anticaSupportHeight: model === 'ANTICA' ? awning.anticaSupportHeight : null,
    anticaSupport: model === 'ANTICA' ? awning.anticaSupport ?? '' : '',
    anticaLoadTube: isAntica ? awning.anticaLoadTube ?? '' : '',
    anticaTubeDiameterMm: isAntica ? awning.anticaTubeDiameterMm ?? null : null,
    anticaLowerMore: model === 'ANTICA' ? awning.anticaLowerMore !== false : true,
    anticaCounterweight: isAntica ? awning.anticaCounterweight ?? '' : '',
    cambioAnticaExtraCm: model === 'CAMBIO ANTICA' ? awning.cambioAnticaExtraCm : null,
    fabricDropAdjustmentCm: supportsFabricDropAdjustment(model) ? awning.fabricDropAdjustmentCm || 0 : 0,
    cambioTelaExtraCm: model === 'CAMBIO TELA' || model === 'CAMBIO IRIS' ? awning.model === model ? awning.cambioTelaExtraCm : defaultCambioTelaExtraCm : null,
    cambioIrisNewZip: model === 'CAMBIO IRIS' ? awning.cambioIrisNewZip !== false : true,
    cambioIrisZipColor: model === 'CAMBIO IRIS' ? awning.cambioIrisZipColor ?? '' : '',
    looseSide: ['GALICIA', 'MONOBLOCK 350', 'AGATA BOX'].includes(model) ? awning.looseSide : '',
    structureNotesEdited: false,
    structureNotes: model === 'SELENA' ? 'BRAZOS STOR · PIEZAS STOR BARANDILLA' : '',
    // La tela es del elemento, no del modelo: sigue al cambiarlo desde la tarjeta.
    fabric: awning.fabric,
    fabricNotes: awning.fabricNotes
  };
}

function nullableNumber(value: unknown) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : null;
}

function normalizeElectraFormSupport(value: unknown, variant: unknown): Awning['electraSupport'] {
  const clean = String(value || '').trim().toUpperCase();
  if (electraHasCofre(variant)) {
    return clean === 'SOPORTE MAXISCREEM BOX' || clean === 'MAXISCREEM BOX'
      ? 'SOPORTE MAXISCREEM BOX'
      : '';
  }
  return normalizeElectraSupport(value) as Awning['electraSupport'];
}

function normalizeElectraMotorPower(device: unknown, value: unknown) {
  if (String(device || '').trim().toUpperCase() !== 'MOTOR') return '';
  return normalizeElectraMotor(value);
}
