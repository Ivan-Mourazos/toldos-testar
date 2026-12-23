import { lacadoLabel } from './lacados.js';
import { effectiveOverride, noteOverride } from './ruleOverrides.js';
import { fabricDropAdjustmentCm } from './fabricDropAdjustment.js';
import { configuredEtTube, curtainBottomAllowanceCm, curtainConfigurationError, curtainFabricAdjustmentCm } from './curtainConfiguration.js';
import { cortinaMotorPower, cortinaMotorPowers } from './curtainMotor.js';
import { resolveMotorRemote } from './motorAccessories.js';
import { tipBushing } from './tipBushing.js';
import { formatNumber } from './math.js';
import { findNegativeCuts, negativeCutMessage } from './cutGuards.js';
import { resolveFabric } from './fabricCatalog.js';
import { calculateFabricUsage, calculateFabricUsageBothWays } from './fabricMath.js';
import { crankSuffix, machineCode, plasticCapSuffix, resolveLacado, universProfileSuffix } from './lacados.js';
import behaviorData from './data/modelBehavior.json' with { type: 'json' };
import { normalizeCortinaParameters } from './cortinaParameters.js';
import { normalizeElectraParameters } from './electraParameters.js';
import { universProfileStockLengths } from './universProfileLengths.js';
import { selenaArmCode } from './selenaArms.js';
import {
  appendSeparateValanceDiagnostic,
  appendSeparateValanceMaterial,
  calculateSeparateValance,
  separateValanceCalculation
} from './separateValance.js';

export function calculateCortina({ order, awning }) {
  const parameters = normalizeCortinaParameters(order.parameters?.cortina);
  const structureColor = awning.structureColor || order.structureColor;
  const lacado = resolveLacado(structureColor);
  const device = normalizeDevice(awning.device);
  const curtainSupport = normalizeCurtainSupport(awning.curtainSupport);
  const fabricSelection = order.sameFabric !== false ? order.fabric : awning.fabric;
  const fabric = fabricSelection ? resolveFabric(fabricSelection) : null;
  // Selena conserva sus reglas. En Cortina el ajuste de tela se elige aparte (Iván, 02/10/2026).
  const deduction = awning.model === 'CORTINA' ? -curtainFabricAdjustmentCm(awning) || 0
    : awning.reglasModificadas && awning.curtainFabricDeductionCm !== null && awning.curtainFabricDeductionCm !== undefined
    ? Math.max(0, Number(awning.curtainFabricDeductionCm) || 0)
    : awning.curtainSkipBottomDeduction ? 0 : parameters.bottomDeductionCm;
  // Cortina y Selena: el motor sigue al tamaño (Q-CO04, Iván 02/10/2026: «los verticales comparten
  // motores»); con el candado manda el elegido.
  const ruleMotor = ['CORTINA', 'SELENA'].includes(awning.model)
    ? cortinaMotorPower({ width: awning.width, projection: awning.projection, curtainHasWindow: awning.curtainHasWindow, fabric })
    : '15/17';
  const chosenMotor = String(awning.motorPower || '');
  const motorPower = device === 'MOTOR'
    ? awning.reglasModificadas && cortinaMotorPowers.includes(chosenMotor) ? chosenMotor : ruleMotor
    : '';
  if (awning.reglasModificadas) {
    if (awning.model !== 'CORTINA') noteOverride('curtainFabricDeductionCm', deduction, awning.curtainSkipBottomDeduction ? 0 : parameters.bottomDeductionCm);
    if (device === 'MOTOR') noteOverride('motorPower', motorPower, ruleMotor);
  }
  const missingFields = [];
  const diagnostics = [];

  if (!structureColor) missingFields.push('lacado');
  if (!fabricSelection) missingFields.push('tela');
  if (!device) missingFields.push('dispositivo válido');
  if (device !== 'MOTOR' && !awning.crankHeight) missingFields.push('altura de manivela');
  if (awning.curtainHasWindow === null) missingFields.push('ventana');
  if (!awning.curtainFinish) missingFields.push('confección');
  const curtainError = awning.model === 'CORTINA' ? curtainConfigurationError(awning) : '';
  if (curtainError) missingFields.push(curtainError);

  const missingWindowDimensions = awning.curtainHasWindow
    ? [...(awning.model === 'CORTINA' ? [] : ['curtainWindowExit']), 'curtainWindowCorner', 'curtainWindowFloorHeight', 'curtainWindowHeight']
      .filter((field) => !Number(awning[field]))
    : [];
  if (missingWindowDimensions.length) missingFields.push('medidas de ventana');

  // Con el soporte Elit vertical, los descuentos de ese soporte en la Electra (Iván, 26/10/2026: «como existe en el
  // Electra, con sus descuentos»). Los demás soportes, los de la Cortina.
  const elit = curtainSupport === 'SOPORTE ELIT VERTICAL'
    ? normalizeElectraParameters(order.parameters?.electra).supportDiscounts['SOPORTE ELIT VERTICAL'] : null;
  const porSoporte = (campo) => elit && Object.fromEntries(Object.entries(elit).map(([d, v]) => [d, v[campo]]));
  const fabricWidthDiscount = effectiveDiscount(awning, 'curtainFabricWidthDiscountCm', porSoporte('fabric') || parameters.fabricWidthDiscounts, device);
  const rollTubeDiscount = effectiveDiscount(awning, 'curtainRollTubeDiscountCm', porSoporte('roll') || parameters.rollTubeDiscounts, device);
  const loadProfileDiscount = effectiveDiscount(awning, 'curtainLoadProfileDiscountCm', porSoporte('loadBar') || parameters.loadProfileDiscounts, device);
  const fabricWidth = round1(awning.width - fabricWidthDiscount);
  const rollTubeLength = round1(awning.width - rollTubeDiscount);
  const structureLength = round1(awning.width - loadProfileDiscount);
  const valance = Math.max(0, Number(awning.valanceHeight) || 0);
  const separateValance = calculateSeparateValance({ awning, seamAllowanceCm: parameters.seamAllowanceCm, seamBaseCm: parameters.seamBaseCm });
  // El margen de 45 lleva el remate de 5 de la bamba: sin bamba de la misma tela
  // no se suma (Iván, 22/09/2026).
  // Selena reutiliza este cálculo: su margen ya lleva el remate cuando hay bamba
  // (selenaRules lo suma), así que aquí no se resta nada.
  const selena = String(awning.model || '').trim().toUpperCase() === 'SELENA';
  const armCode = selena ? selenaArmCode(lacado.suffix) : '';
  const integratedValance = !separateValance.requested && valance > 0;
  const mainDropAllowance = (selena ? !separateValance.requested : integratedValance)
    ? parameters.fabricDropAllowanceCm
    : Math.max(0, parameters.fabricDropAllowanceCm - 5);
  const fabricDrop = round1(awning.projection + mainDropAllowance + (separateValance.requested ? 0 : valance)
    + (selena ? fabricDropAdjustmentCm(awning) : curtainBottomAllowanceCm(awning)) - deduction);
  // El marco de la ventana se confecciona por piezas.
  const calculateUsage = awning.curtainHasWindow
    ? calculateFabricUsage : calculateFabricUsageBothWays;
  const fabricUsage = calculateUsage({
    width: fabricWidth,
    drop: fabricDrop,
    units: awning.units,
    rollWidth: fabric?.width || 120,
    seamAllowanceCm: parameters.seamAllowanceCm,
    seamBaseCm: parameters.seamBaseCm
  });
  const stockLength = chooseStockLength(rollTubeLength, parameters.stockLengths);
  const tube = configuredEtTube(awning);
  const profileStockLength = tube ? 600 : chooseStockLength(structureLength, universProfileStockLengths(universProfileSuffix(lacado.suffix), parameters.stockLengths));
  const overWidth = Number(awning.width) > parameters.standardMaxWidth;
  const overDrop = Number(awning.projection) > parameters.standardMaxDrop;
  const modified = Boolean(awning.reglasModificadas);
  const negativeCuts = missingFields.length === 0
    ? findNegativeCuts([
      { name: 'TELÓN', length: fabricWidth },
      { name: 'CAÍDA DE TELA', length: fabricDrop },
      { name: 'TUBO DE ENROLLE', length: rollTubeLength },
      { name: 'PERFIL DE CARGA', length: structureLength }
    ])
    : [];
  const valid = missingFields.length === 0
    && Boolean(fabric)
    && separateValance.valid
    && Boolean(stockLength) && Boolean(profileStockLength)
    && (!selena || Boolean(armCode))
    && negativeCuts.length === 0
    && fabricDrop > 0
    && (!(overWidth || overDrop) || modified);

  if (negativeCuts.length) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: negativeCutMessage('CORTINA', awning.of, negativeCuts) });
  }
  if (fabricDrop <= 0) diagnostics.push({ level: 'error', awningId: awning.id, message: 'La salida de tela debe ser mayor que cero después del ajuste.' });

  if (fabricSelection && !fabric) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `Tela no encontrada en el catálogo: "${fabricSelection}".` });
  }
  appendSeparateValanceDiagnostic(diagnostics, awning, separateValance);
  if (missingFields.length) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `CORTINA incompleta en OF ${awning.of}: falta ${missingFields.join(' y ')}.` });
  } else if (selena && !armCode) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `SELENA no válida: no hay brazos Stor-21 en ${lacadoLabel(lacado.name)}.` });
  } else if (!stockLength || !profileStockLength) {
    const piece = !stockLength ? `el tubo de ${rollTubeLength}` : `el perfil de ${structureLength}`;
    diagnostics.push({ level: 'error', awningId: awning.id, message: `CORTINA no válida: ningún largo de stock admite ${piece} cm en este lacado.` });
  } else if ((overWidth || overDrop) && !modified) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `CORTINA fuera de estándar: ${awning.width}x${awning.projection} cm, máximo ${parameters.standardMaxWidth}x${parameters.standardMaxDrop} cm.` });
  } else if (overWidth || overDrop || hasDimensionalOverrides(awning) || (modified && deduction !== parameters.bottomDeductionCm)) {
    diagnostics.push({ level: 'warn', awningId: awning.id, message: `Excepción técnica en OF ${awning.of}: reglas de Cortina modificadas.` });
  }
  // Iván, 23/10/2026 (AR2605193): el cristal es el hueco + 2 por lado y su rollo es de 140. Con más de 136 de
  // ventana no cabe y el corte lo parte; se avisa y se propone la ventana que va entera. Decide el técnico.
  if (awning.model === 'CORTINA' && awning.curtainHasWindow) {
    const alto = Number(awning.curtainWindowHeight), ancho = fabricWidth - 2 * Number(awning.curtainWindowCorner || 0);
    if (alto > 0 && Math.min(alto, ancho) + 4 > ROLLO_CRISTAL_CM) diagnostics.push({ level: 'warn', awningId: awning.id,
      message: `Ventana de ${alto} en OF ${awning.of}: el cristal de ${alto + 4} no cabe en el rollo de ${ROLLO_CRISTAL_CM} y saldrá partido. Con la ventana en ${ROLLO_CRISTAL_CM - 4} va entero.` });
  }

  if (tube && structureLength > profileStockLength) diagnostics.push({ level: 'warn', awningId: awning.id,
    message: 'El tubo de la E.T. supera los 600 cm. Hay que empalmarlo.' });
  if (tube && !tube.code) diagnostics.push({ level: 'warn', awningId: awning.id,
    message: 'Hay que reservar a mano el tubo de la E.T. y sus tapones.' });
  const etParts = tube ? etTubeParts(tube, lacado, structureLength, profileStockLength, awning.units) : null;
  const context = { etParts, awning, lacado, device, curtainSupport, fabric, separateValance, stockLength, profileStockLength, structureLength, rollTubeLength, fabricWidth, valance, motorPower, selena, armCode, fabricMl: fabricUsage.ml };
  return {
    of: awning.of,
    description: buildDescription(awning, { fabricWidth, fabricDrop, fabricMl: fabricUsage.ml }),
    materials: valid ? buildMaterials(context) : [],
    despiece: valid ? buildDespiece(context) : null,
    diagnostics,
    calculation: {
      model: 'CORTINA', valid, minimumLine: 0,
      width: awning.width, projection: awning.projection,
      fabricWidth, fabricDrop, fabricMl: fabricUsage.ml, fabricPanels: fabricUsage.panels,
      fabricRotated: fabricUsage.rotated ?? false,
      mainFabricMl: fabricUsage.ml, mainFabricPanels: fabricUsage.panels,
      fabricCode: fabric?.code || '', fabricDescription: fabric?.description || '',
      fabricRollWidth: fabric?.width || 120,
      ...separateValanceCalculation(separateValance),
      structureLength, rollTubeLength, stockLength, loadProfileStockLength: profileStockLength,
      motorPower, armCount: 0,
      curtainSupport,
      curtainFabricDeductionCm: deduction,
      curtainFabricWidthDiscountCm: fabricWidthDiscount,
      curtainRollTubeDiscountCm: rollTubeDiscount,
      curtainLoadProfileDiscountCm: loadProfileDiscount
    }
  };
}

// Reserva contrastada con el consumo real de 184 OF desde 2025 (CPRImputationMaterialMO),
/** Rollo del cristal de las cortinas (CRISTATP140650). */
const ROLLO_CRISTAL_CM = 140;

function etTubeParts(tube, lacado, length, stockLength, count) {
  const units = Math.max(1, Number(count) || 1);
  if (!tube.code) return [{ name: tube.name, reference: '', units, length }];
  const white = lacado.crank === 'BLANCA';
  return [
    { name: 'TUBO E.T. ' + tube.name, reference: tube.code, units, length, unitCode: 'BARRA',
      reservationQuantity: Math.round(units * length / stockLength * 1000000) / 1000000 },
    { name: 'TAPÓN ' + tube.name + (white ? ' BLANCO' : ' NEGRO'), reference: white ? tube.white : tube.black, units: units * 2, length: null }
  ];
}

// 22/09/2026: puente abatible, regleta, máquina, casquillo de punta, varillas y cristal
// se consumían y no se reservaban; el taco de nailon se reservaba y no se consume.
function buildMaterials(context) {
  const { awning, lacado, device, curtainSupport, fabric, separateValance, stockLength, profileStockLength, fabricWidth, valance, motorPower, selena, armCode, fabricMl } = context;
  const units = Math.max(1, Number(awning.units) || 1);
  const suffix = lacado.suffix;
  const materials = [
    supportMaterial(curtainSupport, suffix, units),
    material(`TURA80HG${stockLength}C`, units, 'TUBO DE ENROLLE P801'),
    material(tipBushing('P801').code, units, 'CASQUILLO PUNTA CON EJE Ø78')
  ];
  if (context.etParts) {
    for (const part of context.etParts) {
      if (!part.reference) continue;
      const item = material(part.reference, part.reservationQuantity ?? part.units, part.name);
      if (part.unitCode) item.unitCode = part.unitCode;
      materials.push(item);
    }
  } else materials.push(
    material(`PUNI280${universProfileSuffix(suffix)}${profileStockLength}C`, units, 'TUBO DE CARGA UNIVERS 280'),
    material(`TAPOPLUN280${plasticCapSuffix(lacado)}`, units, 'KIT TAPONES UNIVERS 280')
  );

  if (device === 'MOTOR') {
    materials.push(
      material('SOPORTEUNVHIPRO', units, 'SOPORTE UNIVERSAL HIPRO'),
      material('CORONALT5078', units, 'CORONA ADAPTADA LT50 TUBO Ø78'),
      material('RUEDAMOT801MEC', units, 'RUEDA MOTRIZ A P-801 MECANIZADA'),
      material(motorCode(motorPower), units, `MOTOR SOMFY SUNILUS ${motorPower} IO`),
      // Un mando por motor, como en el resto de modelos (Iván, 02/10/2026).
      material(resolveMotorRemote(awning.sensor).code, units, resolveMotorRemote(awning.sensor).description)
    );
  } else {
    const height = Math.max(0, Number(awning.crankHeight) || 0);
    materials.push(
      material(machineCode(lacado), units, `MÁQUINA MB-11 L-120 ${lacado.crank}`),
      material(machineBushing(device).code, units, machineBushing(device).description),
      material(`MANIVE${crankSuffix(lacado)}${height}C`, units, `MANIVELA LUXE ${height} ${lacado.crank}`)
    );
  }
  // Varillas de vaina al frente de tela: negra arriba; blanca abajo y otra en la
  // bamba (el dibujo CORTINA-* del maestro lleva dos varillas blancas).
  const rodMl = Math.ceil(Number(fabricWidth) || 0) / 100;
  // Selena lleva sus brazos Stor-21 y no usa puente abatible, regleta ni
  // mosquetones: contrastado con las 17 OF con consumo desde 2025.
  if (selena) {
    materials.push(material(armCode, units, 'JGO BRAZOS STOR-21'));
  } else {
    materials.push(
      material('PLEACIN', 2 * units, 'PLETINA PUENTE ABATIBLE ACERO INOX'),
      material('ANIACIN', 2 * units, 'ANILLA PUENTE ABATIBLE ACERO INOX'),
      material('KITREGLETAZAMAK', units, 'KIT REGLETA ZAMAK PRT T20 NX'),
      material('MOSQBOACIN60MM', 2 * units, 'MOSQUETONES INOX 60')
    );
  }
  materials.push(
    material('VARILLAVAINANEG5', round2(rodMl * units), 'VARILLA VAINA NEGRA 4,5MM')
  );
  if (!context.etParts) materials.push(
    material('VARILLAVAINARBLA', round2(rodMl * (valance > 0 ? 2 : 1) * units), 'VARILLA VAINA RIGIDA 5,5 BLANCA')
  );
  if (awning.curtainHasWindow) {
    // Cristal de 140 de ancho: frente de tela menos las dos esquinas y 10 cm de
    // margen. Coincide con lo consumido en las OF con ventana (0212718: 3,90 m).
    const glassCm = Number(fabricWidth) - 2 * (Number(awning.curtainWindowCorner) || 0) + 10;
    if (glassCm > 0) materials.push(material('CRISTATP140650', round2(glassCm / 100 * units), 'CRISTAL UV ALTA TRANSPARENCIA 140 AN'));
  }
  if (fabric) materials.push(material(fabric.code, fabricMl, fabric.description));
  appendSeparateValanceMaterial(materials, separateValance);

  const wall = behaviorData.options.tiposPared.find((item) => item.pared === awning.wallType);
  if (wall?.referencia) materials.push(material(wall.referencia, wall.unidades * units, wall.tornilleria));
  return materials;
}

function buildDespiece(context) {
  const { awning, lacado, device, curtainSupport, stockLength, profileStockLength, structureLength, rollTubeLength, motorPower, selena, armCode } = context;
  const units = Math.max(1, Number(awning.units) || 1);
  const suffix = lacado.suffix;
  const rows = [];
  // Numeración seguida: con máquina hay una fila menos que con motor.
  const push = (_num, name, reference, rowUnits, length = null) => rows.push({ num: rows.length + 1, name, reference, units: rowUnits, length });

  const support = supportMaterial(curtainSupport, suffix, units);
  push(1, support.description, support.code, units);
  push(2, 'TUBO DE ENROLLE P801', `TURA80HG${stockLength}C`, units, rollTubeLength);
  push(3, 'CASQUILLO PUNTA', tipBushing('P801').code, units);
  push(4, device === 'MOTOR' ? 'SOPORTE UNIVERSAL HIPRO' : machineBushing(device).description, device === 'MOTOR' ? 'SOPORTEUNVHIPRO' : machineBushing(device).code, units);
  if (context.etParts) {
    for (const part of context.etParts) rows.push({ num: rows.length + 1, ...part });
  } else {
    push(5, 'TUBO DE CARGA UNIVERS 280', `PUNI280${universProfileSuffix(suffix)}${profileStockLength}C`, units, structureLength);
    push(6, 'KIT TAPONES UNIVERS 280', `TAPOPLUN280${plasticCapSuffix(lacado)}`, units);
  }
  if (device === 'MOTOR') {
    push(7, 'CORONA ADAPTADA LT50 TUBO Ø78', 'CORONALT5078', units);
    push(8, 'RUEDA MOTRIZ A P-801 MECANIZADA', 'RUEDAMOT801MEC', units);
    push(9, `MOTOR SOMFY SUNILUS ${motorPower} IO`, motorCode(motorPower), units);
    push(10, resolveMotorRemote(awning.sensor).description, resolveMotorRemote(awning.sensor).code, units);
  } else {
    const height = Math.max(0, Number(awning.crankHeight) || 0);
    push(7, `MÁQUINA MB-11 L-120 ${lacado.crank}`, machineCode(lacado), units);
    push(8, `MANIVELA LUXE ${height} ${lacado.crank}`, `MANIVE${crankSuffix(lacado)}${height}C`, units, height);
  }
  if (selena) {
    push(0, 'JGO BRAZOS STOR-21', armCode, units);
  } else {
    push(0, 'CADENILLAS INOX', null, 2 * units);
    push(0, 'PUENTE ABATIBLE: PLETINA', 'PLEACIN', 2 * units);
    push(0, 'PUENTE ABATIBLE: ANILLA', 'ANIACIN', 2 * units);
    push(0, 'MOSQUETONES INOX 60', 'MOSQBOACIN60MM', 2 * units);
    push(0, 'KIT REGLETA ZAMAK', 'KITREGLETAZAMAK', units);
  }

  const wall = behaviorData.options.tiposPared.find((item) => item.pared === awning.wallType);
  const anchoring = wall ? { name: wall.tornilleria, reference: wall.referencia || null, units: wall.unidades * units } : null;
  return { rows, anchoring };
}

function material(code, quantity, description) {
  return { code, quantity, description };
}

function supportMaterial(curtainSupport, suffix, units) {
  if (curtainSupport === 'SOPORTE ELIT VERTICAL') return material(`ELITSOST${suffix}`, units, 'JGO. SOPORTE ELIT VERTICAL');
  return curtainSupport === 'MAXISCREEM'
    ? material(`SOPMAXSCR${suffix}`, units, 'JGO. SOPORTE MAXISCREEM')
    : material(`SOPUNI3AGU${suffix}`, units, 'JGO. SOPORTE UNIVERSAL 3 AGUJEROS');
}

function normalizeDevice(value) {
  const clean = String(value || '').trim().toUpperCase();
  if (clean === 'MOTOR') return 'MOTOR';
  if (clean === 'MAQ. INTERIOR' || clean === 'MAQUINA') return 'MAQ. INTERIOR';
  if (clean === 'MAQ. EXTERIOR') return 'MAQ. EXTERIOR';
  return '';
}

function discount(table, device) {
  return Number(table[device || 'MOTOR']) || 0;
}

function normalizeCurtainSupport(value) {
  const limpio = String(value || '').trim().toUpperCase();
  if (limpio.includes('ELIT')) return 'SOPORTE ELIT VERTICAL';
  return limpio === 'MAXISCREEM'
    ? 'MAXISCREEM'
    : 'UNIVERSAL 3 AGUJEROS';
}

function effectiveDiscount(awning, field, table, device) {
  return effectiveOverride(awning, field, discount(table, device));
}

function hasDimensionalOverrides(awning) {
  return Boolean(awning.reglasModificadas) && ['curtainFabricWidthDiscountCm', 'curtainRollTubeDiscountCm', 'curtainLoadProfileDiscountCm']
    .some((field) => awning[field] !== null && awning[field] !== undefined);
}

function chooseStockLength(length, stockLengths) {
  return stockLengths.find((item) => item >= length) || null;
}

function buildDescription(awning, calculation) {
  const window = awning.curtainHasWindow ? 'con ventana' : 'sin ventana';
  const soporte = normalizeCurtainSupport(awning.curtainSupport);
  const support = soporte === 'MAXISCREEM' ? ' · soporte Maxiscreem' : soporte === 'SOPORTE ELIT VERTICAL' ? ' · soporte Elit vertical' : '';
  return `Toldo CORTINA ${formatNumber(awning.width)}x${formatNumber(awning.projection)} · ${window}${support} · tela ${formatNumber(calculation.fabricWidth)}x${formatNumber(calculation.fabricDrop)} · ${formatNumber(calculation.fabricMl)} ml`;
}

// Como en Arzúa: máquina interior con eje 50, exterior con eje 63. En Cortina el
// consumo real va igual (exterior: 15 de 21 OF con eje 63).
function machineBushing(device) {
  return device === 'MAQ. EXTERIOR'
    ? { code: 'CASMAQEJE6378MM', description: 'CASQUILLO MAQUINA EJE 63MM Ø78' }
    : { code: 'CASMAQEJE5078MM', description: 'CASQUILLO MAQUINA EJE 50MM Ø78' };
}

function motorCode(motorPower) {
  return `SUNILUSIO${String(motorPower).replace('/', '//')}`;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function round1(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10) / 10;
}
