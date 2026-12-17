import { lacadoLabel } from './lacados.js';
import { effectiveOverride } from './ruleOverrides.js';
import { fabricDropAdjustmentCm } from './fabricDropAdjustment.js';
import { tipBushing } from './tipBushing.js';
import { formatNumber } from './math.js';
import { resolveFabric } from './fabricCatalog.js';
import { calculateFabricUsageBothWays } from './fabricMath.js';
import { crankSuffix, resolveLacado, machineCode } from './lacados.js';
import behaviorData from './data/modelBehavior.json' with { type: 'json' };
import { resolveMotorRemote } from './motorAccessories.js';
import { onyxArmExists } from './arzuaAvailability.js';
import { boxProfileIssue, boxProfileWarning, pickBoxProfileLength } from './boxAvailability.js';
import { P801_TUBE_LENGTHS, shortestBar } from './barLengths.js';
import {
  normalizeCoralBoxParameters,
  normalizePerlaBoxParameters,
  resolveBoxMotorPower
} from './storbox400Parameters.js';
import {
  appendSeparateValanceDiagnostic,
  appendSeparateValanceMaterial,
  calculateSeparateValance,
  separateValanceCalculation
} from './separateValance.js';

const configs = {
  perla: {
    model: 'PERLA BOX', parameterKey: 'perlaBox', normalize: normalizePerlaBoxParameters,
    supportPrefix: 'SOSTORBS300', profilePrefix: 'PRBOXS300', capPrefix: 'TAPBS300',
    pieceName: 'STORBOX S-300', reserveKitParts: true, motorWheelUnits: 1,
    sharedMotorAccessories: false, rollTubeUnits: 1, reserveTipBushing: true,
    // Perla con máquina gasta el casquillo de eje 50 (104 OF), no el CASTRAEX80.
    machineBushing: { code: 'CASMAQEJE5078MM', description: 'CASQUILLO MAQUINA EJE 50MM Ø78' },
    // Goma amortiguadora de la base del perfil: unos 5 m por toldo (40 de 74 OF).
    rubber: { code: 'GOMAAMORTIG', quantity: 5, description: 'GOMA AMORTIGUADORA BASE 5XØ6X7' }
  },
  coral: {
    model: 'CORAL BOX', parameterKey: 'coralBox', normalize: normalizeCoralBoxParameters,
    supportPrefix: 'SOSTORB400', profilePrefix: 'PRBOX400',
    capPrefix: { MOTOR: 'TAPAMOBOX400', MAQUINA: 'TAPAMAEBOX400' },
    pieceName: 'STORBOX 400', reserveKitParts: true, motorWheelUnits: 1,
    sharedMotorAccessories: true, rollTubeUnits: 1, reserveTipBushing: true,
    // Coral con máquina exterior sí gasta el casquillo de transmisión L-81 (10 de 11 OF).
    machineBushing: { code: 'CASTRAEX80', description: 'CASQUILLO EJE 81MM' },
    rubber: null
  }
};

export function calculatePerlaBox(input) {
  return calculateBox(input, configs.perla);
}

export function calculateCoralBox(input) {
  return calculateBox(input, configs.coral);
}

function calculateBox({ order, awning }, config) {
  const parameters = config.normalize(order.parameters?.[config.parameterKey]);
  const structureColor = awning.structureColor || order.structureColor;
  const lacado = resolveLacado(structureColor);
  const device = normalizeDevice(awning.device);
  const fabricSelection = order.sameFabric !== false ? order.fabric : awning.fabric;
  const fabric = fabricSelection ? resolveFabric(fabricSelection) : null;
  const missingFields = [];
  const diagnostics = [];

  if (!structureColor) missingFields.push('lacado');
  if (!fabricSelection) missingFields.push('tela');
  if (!device) missingFields.push('dispositivo válido');
  if (device === 'MAQUINA' && !awning.crankHeight) missingFields.push('altura de manivela');

  const standardMinimumLine = lookupMinimumLine(parameters.minimumLineByProjection, awning.projection, device);
  const minimumLine = effectiveNumber(awning, 'boxMinimumLineCm', standardMinimumLine);
  const belowMinimum = Number(awning.width) < minimumLine;
  const overMaximum = Number(awning.width) > parameters.standardMaxWidth;
  const modified = Boolean(awning.reglasModificadas);
  const profileDiscount = effectiveNumber(awning, 'boxProfileDiscountCm', parameters.profileDiscountCm[device || 'MOTOR']);
  const rollDiscount = effectiveNumber(awning, 'boxRollDiscountCm', parameters.rollDiscountCm[device || 'MOTOR']);
  const fabricWidthDiscount = effectiveNumber(awning, 'boxFabricWidthDiscountCm', parameters.fabricWidthDiscountCm[device || 'MOTOR']);
  const protectorDiscount = effectiveNumber(awning, 'boxProtectorDiscountCm', parameters.protectorDiscountCm[device || 'MOTOR']);
  const structureLength = round1(awning.width - profileDiscount);
  const rollTubeLength = round1(awning.width - rollDiscount);
  const fabricWidth = round1(awning.width - fabricWidthDiscount);
  const protectorLength = round1(awning.width - protectorDiscount);
  const valance = Math.max(0, Number(awning.valanceHeight) || 0);
  const separateValance = calculateSeparateValance({ awning, seamAllowanceCm: parameters.seamAllowanceCm, seamBaseCm: parameters.seamBaseCm });
  // STORBOX 400 conserva los 45 cm de margen del cuerpo aunque la bamba vaya aparte.
  // Los 5 cm de remate solo van con bamba en la misma tela (Iván, 08/10/2026; como Cambio de tela y Cortina).
  // Con la bamba en otra tela, el Perla y el Coral siguen con salida + 45 (contrato de bamba en otra tela).
  const mainDropAllowance = !separateValance.requested && valance <= 0
    ? Math.max(0, parameters.fabricDropAllowanceCm - 5)
    : parameters.fabricDropAllowanceCm;
  const fabricDrop = round1(awning.projection + mainDropAllowance + (separateValance.requested ? 0 : valance) + fabricDropAdjustmentCm(awning));
  const fabricUsage = calculateFabricUsageBothWays({
    width: fabricWidth,
    drop: fabricDrop,
    units: awning.units,
    rollWidth: fabric?.width || 120,
    seamAllowanceCm: parameters.seamAllowanceCm,
    seamBaseCm: parameters.seamBaseCm
  });
  // Taller, 30/09/2026 (Q-A06): la barra más corta que llegue. El kit de perfiles, el
  // más corto de los que existen en ese lacado (Coral negro: 400 y 500) que llegue al
  // perfil y al protector; el tubo de enrolle, el P801 más corto que llegue al suyo. Antes
  // los dos iban al mismo largo, el habitual de 600.
  const neededLength = Math.max(structureLength, protectorLength);
  const stockLength = pickBoxProfileLength(config.model, lacado.suffix, neededLength);
  const rollStockLength = shortestBar(P801_TUBE_LENGTHS, rollTubeLength);
  const availabilityIssue = structureColor
    ? boxProfileIssue(config.model, lacado.suffix, lacado.name, neededLength)
      || (!onyxArmExists(lacado.suffix, awning.projection) ? `${config.model} no válido: no hay brazo Onyx de ${awning.projection} cm en ${lacadoLabel(lacado.name)}.` : null)
    : null;
  const automaticMotorPower = resolveBoxMotorPower(awning.projection, parameters);
  const motorPower = effectiveMotorPower(awning, automaticMotorPower);
  if (availabilityIssue) diagnostics.push({ level: 'error', awningId: awning.id, message: availabilityIssue });
  const profileWarning = structureColor && !availabilityIssue ? boxProfileWarning(config.model, lacado.suffix, lacado.name, neededLength) : null;
  if (profileWarning) diagnostics.push({ level: 'warn', awningId: awning.id, message: profileWarning });
  const valid = !availabilityIssue && missingFields.length === 0
    && Boolean(fabric)
    && separateValance.valid
    && !belowMinimum
    && Boolean(stockLength)
    && Boolean(rollStockLength)
    && (!overMaximum || modified);

  if (fabricSelection && !fabric) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `Tela no encontrada en el catálogo: "${fabricSelection}".` });
  }
  appendSeparateValanceDiagnostic(diagnostics, awning, separateValance);
  if (missingFields.length) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `${config.model} incompleto en OF ${awning.of}: falta ${missingFields.join(' y ')}.` });
  } else if (belowMinimum) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `${config.model} no válido: frente ${awning.width} cm, mínimo ${minimumLine} cm para salida ${awning.projection} y ${device}.` });
  } else if (overMaximum && !modified) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `${config.model} no válido: frente ${awning.width} cm supera el máximo estándar de ${parameters.standardMaxWidth} cm.` });
  } else if (!stockLength || !rollStockLength) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `${config.model} no válido: ningún largo de stock configurado admite ${Math.max(structureLength, rollTubeLength, protectorLength)} cm.` });
  } else if (modified) {
    diagnostics.push({ level: 'warn', awningId: awning.id, message: `Excepción técnica en OF ${awning.of}: reglas de ${config.model} modificadas.` });
  }

  const context = {
    awning, lacado, device, fabric, separateValance, stockLength, rollStockLength, structureLength, rollTubeLength, protectorLength, config,
    motorPower, fabricMl: fabricUsage.ml
  };
  return {
    of: awning.of,
    description: buildDescription(awning, { fabricWidth, fabricDrop, fabricMl: fabricUsage.ml }, config.model),
    materials: valid ? buildMaterials(context) : [],
    despiece: valid ? buildDespiece(context) : null,
    diagnostics,
    calculation: {
      model: config.model, valid, minimumLine,
      width: awning.width, projection: awning.projection,
      fabricWidth, fabricDrop, fabricMl: fabricUsage.ml, fabricPanels: fabricUsage.panels,
      fabricRotated: fabricUsage.rotated,
      mainFabricMl: fabricUsage.ml, mainFabricPanels: fabricUsage.panels,
      fabricCode: fabric?.code || '', fabricDescription: fabric?.description || '',
      fabricRollWidth: fabric?.width || 120,
      ...separateValanceCalculation(separateValance),
      structureLength, rollTubeLength, stockLength, rollStockLength,
      motorPower: device === 'MOTOR' ? `${motorPower}/17` : '', armCount: 1,
      boxMinimumLineCm: minimumLine,
      boxProfileDiscountCm: profileDiscount,
      boxRollDiscountCm: rollDiscount,
      boxFabricWidthDiscountCm: fabricWidthDiscount,
      boxProtectorDiscountCm: protectorDiscount
    }
  };
}

const refSupport = (config, suffix) => `${config.supportPrefix}${suffix}`;
const refRollTube = (stockLength) => `TURA80HG${stockLength}C`;
const refProfiles = (config, suffix, stockLength) => `${config.profilePrefix}${suffix}${stockLength}C`;
const refCaps = (config, device, suffix) => `${typeof config.capPrefix === 'string' ? config.capPrefix : config.capPrefix[device]}${suffix}`;
const refArm = (suffix, projection) => `BONYX${suffix}${projection}C`;
const refCrank = (lacado, height) => `MANIVE${crankSuffix(lacado)}${height}C`;

function buildMaterials(context) {
  const { awning, lacado, device, fabric, separateValance, stockLength, rollStockLength, motorPower, fabricMl, config } = context;
  const units = Math.max(1, Number(awning.units) || 1);
  const suffix = lacado.suffix;
  const materials = [];
  // Varillas de vaina al largo del perfil: en Perla y Coral la blanca va del mismo
  // largo que la negra (no el doble, como en el Arzúa).
  const varillaMl = Math.ceil(Number(context.structureLength) || 0) / 100;
  if (config.reserveKitParts) materials.push({ code: refSupport(config, suffix), quantity: units, description: `JUEGO SOPORTE ${config.pieceName}` });
  materials.push({ code: refRollTube(rollStockLength), quantity: config.rollTubeUnits * units, description: 'TUBO DE ENROLLE P801' });
  if (config.reserveTipBushing) materials.push({ code: tipBushing('P801').code, quantity: units, description: tipBushing('P801').description });
  if (config.reserveKitParts) {
    materials.push(
      { code: refProfiles(config, suffix, stockLength), quantity: units, description: `KIT PERFILES ${config.pieceName}` },
      { code: refCaps(config, device, suffix), quantity: units, description: `KIT TAPAS ${device} ${config.pieceName}` }
    );
  }
  materials.push({ code: refArm(suffix, awning.projection), quantity: units, description: 'JUEGO DE BRAZOS ONYX' });

  if (device === 'MOTOR') {
    const remote = resolveMotorRemote(awning.sensor);
    const sharedAccessory = config.sharedMotorAccessories ? { aggregation: 'max' } : {};
    materials.push(
      // El kit que se consume es el del Arzúa: rueda P-801 mecanizada y corona LT60.
      { code: 'RUEDAMOT801MEC', quantity: config.motorWheelUnits * units, description: 'RUEDA MOTRIZ A P-801 MECANIZADA' },
      { code: `SUNEAIO${motorPower}//17`, quantity: units, description: `MOTOR SOMFY SUNEA ${motorPower}/17 IO` },
      { code: 'CORONALT60', quantity: units, description: 'CORONA ADAPTADA LT60 P-801' },
      { code: 'SOPORTEUNVHIPRO', quantity: units, description: 'SOPORTE UNIVERSAL HIPRO' },
      { code: remote.code, quantity: units, description: remote.description, ...sharedAccessory }
    );
    const sensor = sensorMaterial(awning.sensor);
    if (sensor) materials.push({ ...sensor, quantity: units, ...sharedAccessory });
  } else {
    const crankHeight = Math.max(0, Number(awning.crankHeight) || 0);
    materials.push(
      { code: config.machineBushing.code, quantity: units, description: config.machineBushing.description },
      { code: machineCode(lacado), quantity: units, description: `MÁQUINA MB-11 L-120 ${lacado.crank}` },
      { code: refCrank(lacado, crankHeight), quantity: units, description: `MANIVELA LUXE ${lacado.crank} ${crankHeight}` }
    );
  }
  materials.push(
    { code: 'VARILLAVAINANEG5', quantity: round1(varillaMl * units), description: 'VARILLA VAINA NEGRA 4,5MM' },
    { code: 'VARILLAVAINARBLA', quantity: round1(varillaMl * units), description: 'VARILLA VAINA RIGIDA 5,5 BLANCA' }
  );
  if (config.rubber) materials.push({ code: config.rubber.code, quantity: config.rubber.quantity * units, description: config.rubber.description });
  if (fabric) materials.push({ code: fabric.code, quantity: fabricMl, description: fabric.description });
  appendSeparateValanceMaterial(materials, separateValance);

  const wallEntry = behaviorData.options.tiposPared.find((item) => item.pared === awning.wallType);
  if (wallEntry?.referencia) materials.push({ code: wallEntry.referencia, quantity: wallEntry.unidades * units, description: wallEntry.tornilleria });
  return materials;
}

function buildDespiece(context) {
  const { awning, lacado, device, stockLength, rollStockLength, structureLength, rollTubeLength, motorPower, config } = context;
  const units = Math.max(1, Number(awning.units) || 1);
  const suffix = lacado.suffix;
  const rows = [];
  // Numeración correlativa: los números fijos dejaban huecos (sin el 9 a motor).
  const push = (_num, name, reference, rowUnits, length = null) => rows.push({ num: rows.length + 1, name, reference, units: rowUnits, length });

  push(1, `JUEGO SOPORTE ${config.pieceName}`, refSupport(config, suffix), units);
  push(2, 'TUBO DE ENROLLE P801', refRollTube(rollStockLength), units, rollTubeLength);
  push(3, 'CASQUILLO PUNTA', tipBushing('P801').code, units);
  push(4, device === 'MOTOR' ? 'RUEDA MOTRIZ A P-801 MECANIZADA' : config.machineBushing.description, device === 'MOTOR' ? 'RUEDAMOT801MEC' : config.machineBushing.code, units);
  push(5, `KIT PERFILES ${config.pieceName}`, refProfiles(config, suffix, stockLength), units, structureLength);
  push(6, `KIT TAPAS ${device} ${config.pieceName}`, refCaps(config, device, suffix), units);
  push(7, 'JUEGO DE BRAZOS ONYX', refArm(suffix, awning.projection), units, awning.projection);
  push(8, 'JUEGO DE TERMINALES', null, units);
  if (device === 'MOTOR') {
    const remote = resolveMotorRemote(awning.sensor);
    push(10, `MOTOR SOMFY SUNEA ${motorPower}/17 IO`, `SUNEAIO${motorPower}//17`, units);
    push(11, 'CORONA ADAPTADA LT60 P-801', 'CORONALT60', units);
    push(12, 'SOPORTE UNIVERSAL HIPRO', 'SOPORTEUNVHIPRO', units);
    push(21, remote.description, remote.code, units);
    const sensor = sensorMaterial(awning.sensor);
    if (sensor) push(22, sensor.description, sensor.code, units);
  } else {
    const height = Math.max(0, Number(awning.crankHeight) || 0);
    push(9, `MÁQUINA MB-11 L-120 ${lacado.crank}`, machineCode(lacado), units);
    push(10, `MANIVELA LUXE ${lacado.crank} ${height}`, refCrank(lacado, height), units, height);
    push(12, 'KIT DE TORNILLOS MAQUINA', null, units);
  }
  if (config.rubber) push(13, config.rubber.description, config.rubber.code, config.rubber.quantity * units);

  const wallEntry = behaviorData.options.tiposPared.find((item) => item.pared === awning.wallType);
  const anchoring = wallEntry
    ? { name: wallEntry.tornilleria, reference: wallEntry.referencia || null, units: wallEntry.unidades * units }
    : null;
  return { rows, anchoring };
}

function sensorMaterial(value) {
  const sensor = String(value || '').trim().toUpperCase();
  if (sensor === 'MOVIMIENTO') return { code: 'EOLIS3DIO', description: 'EOLIS 3D WIREFREE IO' };
  if (sensor === 'EOLIS IO') return { code: 'EOLISSENSORIO', description: 'EOLIS SENSOR IO' };
  if (sensor === 'SOL') return { code: 'SUNISIIIO', description: 'SUNIS II IO' };
  return null;
}

function lookupMinimumLine(rows, projection, device) {
  const exact = rows.find((item) => item.projection === Number(projection));
  const next = rows.find((item) => item.projection >= Number(projection));
  const row = exact || next || rows[rows.length - 1];
  return row.values[device || 'MOTOR'];
}

function normalizeDevice(value) {
  const clean = String(value || '').trim().toUpperCase();
  if (clean === 'MOTOR') return 'MOTOR';
  if (clean.includes('MAQ')) return 'MAQUINA';
  return '';
}

function effectiveNumber(awning, field, fallback) { return effectiveOverride(awning, field, fallback); }

function effectiveMotorPower(awning, fallback) {
  if (!awning.reglasModificadas) return fallback;
  const parsed = Number.parseInt(String(awning.motorPower || ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function buildDescription(awning, calculation, model) {
  const valance = Math.max(0, Number(awning.valanceHeight) || 0);
  const valanceText = valance > 0 ? ` · bambalina incluida de ${valance + 5} cm, hecha de ${valance} cm` : '';
  return `Toldo ${model} ${awning.width}x${awning.projection} · tela ${formatNumber(calculation.fabricWidth)}x${formatNumber(calculation.fabricDrop)} · paño ${formatNumber(calculation.fabricMl)} ml${valanceText}`;
}

function round1(value) {
  return Math.round(Number(value) * 10) / 10;
}
