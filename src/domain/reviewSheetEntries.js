import { letraToldo } from './awningCompleteness.js';
import { formatNumber } from './math.js';
import { fabricDropAdjustmentCm } from './fabricDropAdjustment.js';
import { resolveCambioTelaExtraCm } from './fabricJobParameters.js';
import { resolveFabric } from './fabricCatalog.js';
import { getFieldVisibility, isFabricOnlyModel, isVerticalAwningModel, normalizeValanceFinish } from './modelBehavior.js';
import {
  normalizeAnticaVariant,
  resolveAnticaRoundEntry
} from './anticaRules.js';
import { anticaLoadTubeLabel, isLegacyAnticaConfig } from './anticaConfig.js';
import { normalizeDropArmMode, supportsVerticalDropArm } from './dropArmMode.js';
import { configuredEtTube, formatCurtainVelcroLabel } from './curtainConfiguration.js';
import { normalizeSolapas } from './solapasRules.js';
import { lacadoLabel } from './lacados.js';
import { irisGuideFixingForPlacement } from './irisParameters.js';
import { normalizeEmbudo, etiquetasEmbudo } from './embudoConfiguration.js';
import { resolverDelanteEnrollable, resolverTipoEnrollable } from './enrollableOpciones.js';

const legacyModelNames = {
  'AMBAR BOX': 'Microbox 300', 'AGATA BOX': 'Modul 400 / Modulbox', 'CUARZO BOX': 'Storbox 250',
  'PERLA BOX': 'Storbox S-300', 'CORAL BOX': 'Storbox 400', MAXISCREEM: 'Diana vertical',
  ELECTRA: 'Elit Vertical'
};

const preferredLabels = {
  MAQUINA: 'Máquina', 'MAQ. INTERIOR': 'Máq. interior', 'MAQ. EXTERIOR': 'Máq. exterior',
  'M.F.DER': 'M.F. derecha', 'M.F IZQ': 'M.F. izquierda', 'ENTRE PAREDES': 'Entre paredes',
  'DIRECTA A PARED': 'Directa a pared', TECHO: 'Techo', FRONTAL: 'Frontal', SI: 'Sí', NO: 'No',
  HERA: 'HERA',
  'ENTRADA TUBO Ø33 MM': 'Entrada tubo Ø33 mm',
  'ENTRADA TUBO Ø42 MM': 'Entrada tubo Ø42 mm',
  'HERA 43 MAQUINA': 'HERA 43 máquina',
  'HERA 56 MAQUINA': 'HERA 56 máquina',
  'HERA 56 MOTOR': 'HERA 56 motor',
  'TOLDO-VELCRO': 'Toldo con velcro',
  'CAMBIO ENROLLABLE': 'Cambio de enrollable',
  SUPLEMENTO: 'Suplemento',
  BASE: 'Salida base', FINISHED: 'Tela terminada',
  STANDARD: 'Estándar', VERTICAL_170: 'Bajada vertical 170°'
};

export function buildReviewSheetEntries(order, calculation) {
  return (order.awnings || []).map((awning, index) => {
    const fields = getFieldVisibility({ model: awning.model, device: awning.device });
    const ofBlock = findOfBlock(calculation, awning, index);
    const diagnostics = (calculation.diagnostics || []).filter((item) => !item.awningId || item.awningId === awning.id);
    const fabricOnly = isFabricOnlyModel(awning.model);
    const isHera = awning.model === 'HERA';
    const hasValance = awning.model === 'BAMBALINA' || Number(awning.valanceHeight) > 0;
    const standaloneValance = awning.model === 'BAMBALINA';
    const anticaVariant = normalizeAnticaVariant(awning.anticaVariant);
    const roundAnticaEntry = resolveAnticaRoundEntry(anticaVariant);
    const cambioAntica = awning.model === 'CAMBIO ANTICA';
    const valanceFinish = normalizeValanceFinish(awning, awning.remate || order.remate);
    const cardFields = [];

    addField(cardFields, 'OF', awning.of, true);
    if (fields.dimensions.includes('width')) addField(cardFields, cambioAntica ? 'Frente de tela' : 'Frente', measure(awning.width), true);
    if (fields.dimensions.includes('projection')) {
      const projectionLabel = cambioAntica
        ? 'Caída de tela'
        : awning.model === 'ANTICA' && (roundAnticaEntry || !isLegacyAnticaConfig(awning)) ? 'Salida brazo' : isVerticalAwningModel(awning.model) ? 'Caída' : 'Salida';
      addField(cardFields, projectionLabel, measure(awning.projection), true);
    }
    // IRIS no tiene width/projection entre sus dimensions, así que las dos
    // tarjetas de arriba no se emiten. Sin esto, la hoja de revisión enseñaría
    // solo medidas ya descontadas y el revisor no tendría contra qué comparar.
    if (awning.model === 'IRIS') {
      addField(cardFields, 'Frente superior', measure(awning.irisFrontTop), true);
      addField(cardFields, 'Salida izquierda', measure(awning.irisExitLeft), true);
      if (!awning.irisAssumeSquare) {
        addField(cardFields, 'Frente inferior', measure(awning.irisFrontBottom), true);
        addField(cardFields, 'Salida derecha', measure(awning.irisExitRight), true);
        addField(cardFields, 'Diagonal 1', measure(awning.irisDiagonal1), true);
        addField(cardFields, 'Diagonal 2', measure(awning.irisDiagonal2), true);
      }
      if (ofBlock?.calculation) {
        addField(cardFields, 'Frente escuadrado', measure(ofBlock.calculation.width), true);
        addField(cardFields, 'Caída escuadrada', measure(ofBlock.calculation.projection), true);
      }
      addField(cardFields, 'Tipo de guía', awning.irisGuideType, true);
      addField(cardFields, 'Fijación de guía', irisGuideFixingForPlacement(awning.placement), true);
      if (ofBlock?.calculation?.irisBoxShape) addField(cardFields, 'Forma del cofre', ofBlock.calculation.irisBoxShape, true);
    }
    if (supportsVerticalDropArm(awning.model)) {
      addField(cardFields, 'Posición de trabajo', normalizeDropArmMode(awning.dropArmMode), true);
    }
    if (isHera) addField(cardFields, 'Variante', awning.submodel, true);
    if (!fabricOnly && ofBlock?.calculation) {
      addField(cardFields, 'Frente tela', measure(ofBlock.calculation.fabricWidth), true);
      addField(cardFields, isVerticalAwningModel(awning.model) ? 'Caída tela' : 'Salida tela', measure(ofBlock.calculation.fabricDrop), true);
      if (normalizeDropArmMode(ofBlock.calculation.dropArmMode) === 'VERTICAL_170') {
        addField(cardFields, 'Margen vertical', measure(ofBlock.calculation.dropArmVerticalAllowanceCm), true);
      }
    }
    if (isHera && ofBlock?.calculation) {
      const calc = ofBlock.calculation;
      if (Number(calc.fabricCutWidth) !== Number(calc.fabricWidth)) addField(cardFields, 'Frente de corte', measure(calc.fabricCutWidth), true);
      if (Number(calc.fabricCutDrop) !== Number(calc.fabricDrop)) addField(cardFields, 'Salida de corte', measure(calc.fabricCutDrop), true);
      if (awning.submodel !== 'HERA 56 MOTOR') addField(cardFields, 'Altura instalación', measure(awning.height), true);
      addField(cardFields, 'Tubo calculado', measure(calc.rollTubeLength), true);
      addField(cardFields, 'Cadena', calc.chainLength === null ? 'NO LLEVA' : measure(calc.chainLength), true);
      if (calc.chainRingLength != null) {
        addField(cardFields, 'Anillo cerrado', measure(calc.chainRingLength), true);
        addField(cardFields, 'Color cadena', awning.heraChainColor || 'PENDIENTE', true);
        addField(cardFields, 'Artículo cadena', calc.chainRingCode || 'Pendiente compras');
      }
      addField(cardFields, 'Empate cliente', awning.heraJoin, true);
      addField(cardFields, 'Arriba', awning.heraTopFinish || 'VARILLA PLANA', true);
      addField(cardFields, 'Abajo', awning.heraBottomFinish, true);
      addField(cardFields, 'Cara interior', awning.heraInteriorFace ? `${awning.heraInteriorFace} DENTRO` : '', true);
      addField(cardFields, 'Paños', calc.fabricPanels, true);
      addField(cardFields, 'Metros tela', `${formatNumber(calc.fabricMl)} ml`, true);
      if (calc.specialTubeRequired) addField(cardFields, 'Aviso', 'TUBO ESPECIAL · CAMBIAR PRESUPUESTO', true);
    }
    if (fields.dimensions.includes('valanceHeight')) addField(cardFields, standaloneValance ? 'Alto' : 'Bamba (cm)', measure(awning.valanceHeight), true);
    if (hasValance) {
      addField(cardFields, 'Curva bamba', awning.valanceCurve, true);
      if (!standaloneValance) addField(cardFields, 'Tela bamba', fabricLabel(awning.valanceFabric) || 'IGUAL QUE LA TELA', true);
      addField(cardFields, 'Remate', valanceFinish, true);
      if (valanceFinish === 'OTRO') addField(cardFields, 'Color remate', awning.remateColor, true);
    }
    if (awning.model === 'ENROLLABLE') {
      addField(cardFields, 'Tipo', resolverTipoEnrollable(awning) === 'CAMBIO TELA' ? 'CAMBIO DE TELA' : resolverTipoEnrollable(awning), true);
      addField(cardFields, 'Delante', resolverDelanteEnrollable(awning), true);
    } else if (awning.fabricDiagramOverride) addField(cardFields, 'Dibujo de confección', awning.fabricDiagramOverride, true);
    if (fields.tubeLoad) addField(cardFields, 'Tubo de carga', awning.tubeLoad, true);
    if (fields.submodel && !isHera) addField(cardFields, 'Variante', awning.submodel, true);
    const isAnticaModel = awning.model === 'ANTICA' || awning.model === 'CAMBIO ANTICA';
    if (isAnticaModel && isLegacyAnticaConfig(awning)) addField(cardFields, 'Configuración Antica', awning.anticaVariant, true);
    if (isAnticaModel && !isLegacyAnticaConfig(awning)) {
      // Configurador nuevo (16/12/2026): los mismos nombres que en la tarjeta.
      if (awning.model === 'ANTICA') addField(cardFields, 'Soporte', awning.anticaSupport === 'OTRO' ? 'OTRO' : awning.anticaSupport ? '3 AGUJEROS' : '', true);
      addField(cardFields, 'Tubo de carga', anticaLoadTubeLabel(awning), true);
      if (awning.model === 'ANTICA') addField(cardFields, 'Bajar más de 90° (+15)', awning.anticaLowerMore === false ? 'NO' : 'SÍ', true);
      if (Number(awning.valanceHeight) > 0) addField(cardFields, 'Contrapeso', awning.anticaCounterweight === 'SI' ? 'SÍ' : awning.anticaCounterweight === 'NO' ? 'NO' : '', true);
    }
    if (fabricDropAdjustmentCm(awning)) addField(cardFields, 'Ajuste de tela', `${fabricDropAdjustmentCm(awning) > 0 ? '+' : '−'}${measure(Math.abs(fabricDropAdjustmentCm(awning)))}`, true);
    if (cambioAntica && Number(awning.cambioAnticaExtraCm)) addField(cardFields, 'Sumado a la caída', measure(awning.cambioAnticaExtraCm), true);
    if (awning.model === 'CAMBIO TELA') {
      const extra = resolveCambioTelaExtraCm(awning);
      addField(cardFields, 'Sumar para enrolle y tubo (cm)', extra === null ? '' : formatNumber(extra), true);
    }
    if (awning.model === 'ANTICA' && (awning.anticaVariant === 'SOPORTE FIJO 3 AGUJEROS' || roundAnticaEntry || !isLegacyAnticaConfig(awning))) {
      addField(cardFields, 'Altura soporte-brazo', measure(awning.anticaSupportHeight), true);
    }
    if (fields.requiresStructureColor) addField(cardFields, 'Lacado', lacadoLabel(awning.structureColor || order.structureColor) || 'SIN INDICAR', true);
    if (fields.requiresRotFabric && !standaloneValance) addField(cardFields, 'Rotulación tela', yesNo(awning.rotFabric), true);
    if (hasValance) addField(cardFields, 'Rotulación bamba', yesNo(awning.rotValance), true);

    if (awning.model === 'ELECTRA') addField(cardFields, 'Soporte', awning.electraSupport, true);
    if (String(awning.model || '').includes('CORTINA') || awning.model === 'ELECTRA') {
      if (awning.model === 'CORTINA') addField(cardFields, 'Soporte', awning.curtainSupport || 'UNIVERSAL 3 AGUJEROS', true);
      if (awning.model === 'CAMBIO CORTINA') addField(cardFields, 'Arriba', awning.curtainTopFinish || 'VARILLA', true);
      const windowValue = awning.curtainHasWindow === null || awning.curtainHasWindow === undefined
        ? '' : awning.curtainHasWindow ? 'CON VENTANA' : 'SIN VENTANA';
      addField(cardFields, 'Ventana', windowValue, true);
      const tube = configuredEtTube(awning);
      if (tube) addField(cardFields, 'Tubo de la E.T.', tube.name, true);
      if (windowValue) addField(cardFields, 'Confección', awning.curtainFinish, true);
      if (awning.curtainFinish === 'VELCRO' && (awning.model === 'CORTINA' || awning.model === 'CAMBIO CORTINA')) {
        addField(cardFields, 'Velcro', formatCurtainVelcroLabel(awning), true);
      }
      if (awning.curtainHasWindow) {
        addField(cardFields, 'Salida ventana', measure(awning.curtainWindowExit), true);
        addField(cardFields, 'Esquina', measure(awning.curtainWindowCorner), true);
        addField(cardFields, 'Suelo-ventana', measure(awning.curtainWindowFloorHeight), true);
        addField(cardFields, 'H. ventana', measure(awning.curtainWindowHeight), true);
      }
    }
    if (awning.model === 'EMBUDO') {
      const e = normalizeEmbudo(awning.embudo), etiquetas = etiquetasEmbudo(e);
      addField(cardFields, 'Forma del embudo', e.forma, true);
      addField(cardFields, 'Alto del embudo (cm)', formatNumber(e.alto), true);
      addField(cardFields, e.forma === 'RECTO' ? 'Contorno (cm)' : 'Contorno de arriba (cm)', formatNumber(e.contornoArriba), true);
      if (e.forma === 'CÓNICO') addField(cardFields, 'Contorno de abajo (cm)', formatNumber(e.contornoAbajo), true);
      addField(cardFields, 'Cierre (cm)', formatNumber(e.cierre), true);
      addField(cardFields, 'Remate de arriba', e.remateArriba, true);
      addField(cardFields, 'Remate de abajo', e.remateAbajo, true);
      if (e.remateArriba === 'BASTILLA') addField(cardFields, 'Bastilla de arriba (cm)', formatNumber(e.bastillaArriba), true);
      if (e.remateAbajo === 'BASTILLA') addField(cardFields, 'Bastilla de abajo (cm)', formatNumber(e.bastillaAbajo), true);
      addField(cardFields, 'Sujeción del embudo', e.sujecion, true);
      if (e.sujecion !== 'NINGUNA') {
        addField(cardFields, 'Ancho de cinta (mm)', formatNumber(e.anchoCinta), true);
        addField(cardFields, 'Largo de cinta (cm)', formatNumber(e.largoCinta), true);
      }
      addField(cardFields, 'Confección del embudo', [etiquetas.cierre, ...etiquetas.cinta, 'DERECHO'].join(' · '), true);
    }
    if (awning.model === 'SOLAPAS') {
      const solapas = normalizeSolapas(awning.solapas, awning.bastilla);
      addField(cardFields, 'Confección solapas', awning.bastilla ? 'CON BASTILLA' : 'AL CORTE', true);
      for (const s of solapas) {
        const anchoTxt = s.oblicua ? measure(s.ancho) + '..' + measure(s.ancho2) : measure(s.ancho);
        addField(cardFields, 'Solapa ' + s.nombre, measure(s.largo) + ' × ' + anchoTxt + ' cm', true);
      }
    }
    if (awning.model === 'SELENA') addField(cardFields, 'Sistema', 'BRAZOS STOR · 2 UDS.', true);

    if (order.sameFabric === false) addField(cardFields, 'Tela', fabricLabel(awning.fabric), true);
    if (fields.device) addField(cardFields, 'Dispositivo', awning.device, true);
    if (awning.model === 'ELECTRA' && awning.device === 'MOTOR') addField(cardFields, 'Motor Electra', awning.motorPower, true);
    if (fields.sensor) addField(cardFields, 'Sensor', awning.sensor, true);
    if (fields.motorLocation) addField(cardFields, 'Posición motor', awning.machineSide, true);
    if (fields.machineLocation) addField(cardFields, 'Lado máquina', awning.machineSide, true);
    if (fields.crankHeight) addField(cardFields, 'Altura manivela', measure(awning.crankHeight), true);
    if (awning.model === 'ANTICA') {
      addField(cardFields, 'Brazos por toldo', String(ofBlock?.calculation?.armCount || awning.structureArmCount || ''), true);
      if (fields.crankHeight) addField(cardFields, 'Color manivela', awning.anticaCrankColor || 'AUTOMÁTICO', true);
    }
    if (fields.placement) addField(cardFields, 'Colocación', awning.placement, true);
    if (fields.wallType) addField(cardFields, 'Tipo de pared', awning.wallType || 'NO INDICADA', true);
    if (fields.arms) addField(cardFields, 'Nº de brazos', awning.armCount, true);
    // Q-A04: con brazos impares, el lado del suelto es opcional; vacío, lo elige el taller.
    if (['GALICIA', 'MONOBLOCK 350', 'AGATA BOX'].includes(awning.model) && Number(ofBlock?.calculation?.armCount ?? awning.armCount) % 2 === 1) {
      addField(cardFields, 'Lado del brazo suelto', awning.looseSide || 'LO DECIDE EL TALLER', true);
    }

    return {
      awning, letter: letraToldo(awning, index), tag: `${fabricOnly ? 'TELA' : 'TOLDO'} ${letraToldo(awning, index)}`,
      title: reviewDisplayLabel(awning.model || 'MODELO SIN INDICAR'),
      legacyTitle: legacyModelNames[String(awning.model || '').toUpperCase()] || '',
      status: reviewStatus(awning, ofBlock, diagnostics), fields: cardFields,
      notes: fabricOnly ? [] : [{ label: 'Obs. estructura', value: reviewDisplayValue(awning.structureNotes) }],
      modified: Boolean(awning.reglasModificadas)
    };
  });
}

function addField(fields, label, value, preserveBlank = false) {
  if (!preserveBlank && (value === '' || value === null || value === undefined)) return;
  fields.push({ label, value: reviewDisplayValue(value) });
}

function findOfBlock(calculation, awning, index) {
  return (calculation.ofs || []).find((item) => item.awningId && item.awningId === awning.id)
    || (calculation.ofs || []).find((item) => item.awningIndex === index) || calculation.ofs?.[index] || null;
}

function reviewStatus(awning, ofBlock, diagnostics) {
  if (!awning.model || !awning.of || !ofBlock) return 'INCOMPLETO';
  if (diagnostics.some((item) => item.level === 'error' || item.level === 'pending')) return 'REVISAR';
  return ofBlock.calculation?.valid ? 'VÁLIDO' : 'REVISAR';
}

export function reviewDisplayValue(value) {
  if (value === '' || value === null || value === undefined) return '—';
  return reviewDisplayLabel(String(value));
}

export function reviewDisplayLabel(value) {
  const text = String(value || '');
  if (preferredLabels[text]) return preferredLabels[text];
  if (!text || text !== text.toLocaleUpperCase('es-ES')) return text;
  const sentence = text.toLocaleLowerCase('es-ES');
  return `${sentence.charAt(0).toLocaleUpperCase('es-ES')}${sentence.slice(1)}`
    .replace(/\b(r|ral)-(?=\d)/g, (code) => code.toLocaleUpperCase('es-ES'));
}

function measure(input) {
  const number = Number(input);
  if (!Number.isFinite(number) || number === 0) return '';
  return formatNumber(number);
}

function yesNo(value) {
  if (String(value || '').toUpperCase() === 'SI') return 'Sí';
  if (String(value || '').toUpperCase() === 'NO') return 'No';
  return value;
}

export function fabricLabel(selection) {
  if (!selection) return '';
  const fabric = resolveFabric(selection);
  if (!fabric) return String(selection);
  return `${fabric.description || 'TELA'} · ${fabric.code}`;
}
