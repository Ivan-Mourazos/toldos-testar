import { lacadoLabel } from './lacados.js';
import { effectiveOverride, isOverridden } from './ruleOverrides.js';
import { fabricDropAdjustmentCm } from './fabricDropAdjustment.js';
import { tipBushing } from './tipBushing.js';
import { formatNumber } from './math.js';
import { resolveFabric } from './fabricCatalog.js';
import { calculateFabricUsageBothWays } from './fabricMath.js';
import { crankSuffix, machineCode, resolveLacado } from './lacados.js';
import behaviorData from './data/modelBehavior.json' with { type: 'json' };
import { resolveMotorRemote } from './motorAccessories.js';
import { ambarPlacementGroup, normalizeAmbarBoxParameters } from './ambarBoxParameters.js';
import { ambarCapsExist, boxProfileIssue, boxProfileWarning, pickBoxProfileLength } from './boxAvailability.js';
import { P701_TUBE_LENGTHS, shortestBar } from './barLengths.js';
import { puntoRectoArmCode } from './puntoRectoArms.js';
import {
  calculateVerticalDropArmFabricDrop,
  isVerticalDropArmMode,
  normalizeDropArmMode
} from './dropArmMode.js';
import {
  appendSeparateValanceDiagnostic,
  appendSeparateValanceMaterial,
  calculateSeparateValance,
  separateValanceCalculation
} from './separateValance.js';

export function calculateAmbarBox({ order, awning }) {
  const parameters = normalizeAmbarBoxParameters(order.parameters?.ambarBox);
  const structureColor = awning.structureColor || order.structureColor;
  const lacado = resolveLacado(structureColor);
  const device = normalizeDevice(awning.device);
  const placement = normalizePlacement(awning.placement);
  const placementGroup = ambarPlacementGroup(placement);
  const fabricSelection = order.sameFabric !== false ? order.fabric : awning.fabric;
  const fabric = fabricSelection ? resolveFabric(fabricSelection) : null;
  const modified = Boolean(awning.reglasModificadas);
  const dropArmMode = normalizeDropArmMode(awning.dropArmMode);
  const verticalDrop = isVerticalDropArmMode(dropArmMode);
  const diagnostics = [];
  const missingFields = [];

  if (!structureColor) missingFields.push('lacado');
  if (!fabricSelection) missingFields.push('tela');
  if (!device) missingFields.push('dispositivo válido');
  if (!placement) missingFields.push('colocación');
  if (device === 'MAQUINA' && !awning.crankHeight) missingFields.push('altura de manivela');

  const discounts = {
    fabric: effectiveNumber(awning, 'ambarFabricWidthDiscountCm', parameters.fabricWidthDiscounts[placementGroup][device || 'MAQUINA']),
    roll: effectiveNumber(awning, 'ambarRollDiscountCm', parameters.rollTubeDiscounts[placementGroup][device || 'MAQUINA']),
    profile: effectiveNumber(awning, 'ambarProfileDiscountCm', parameters.profileDiscounts[placementGroup][device || 'MAQUINA'])
  };
  const dropMultiplier = effectiveNumber(awning, 'ambarFabricDropMultiplier', parameters.fabricDropMultiplier);
  const dropAllowance = effectiveNumber(awning, 'ambarFabricDropAllowanceCm', parameters.fabricDropAllowanceCm);
  const verticalDropAllowance = effectiveNumber(awning, 'dropArmVerticalAllowanceCm', parameters.verticalFabricDropAllowanceCm);
  const valance = Math.max(0, Number(awning.valanceHeight) || 0);
  const fabricWidth = round1(Number(awning.width) - discounts.fabric);
  const separateValance = calculateSeparateValance({ awning, seamAllowanceCm: parameters.seamAllowanceCm, seamBaseCm: parameters.seamBaseCm });
  // Los 5 cm de remate solo van con bamba en la misma tela (Iván, 08/10/2026; como Cambio de tela y Cortina).
  const mainDropAllowance = separateValance.requested || (valance <= 0 && !isOverridden(awning, 'ambarFabricDropAllowanceCm')) ? Math.max(0, dropAllowance - 5) : dropAllowance;
  const fabricDropUnadjusted = verticalDrop
    ? calculateVerticalDropArmFabricDrop({
        projection: awning.projection,
        allowanceCm: verticalDropAllowance,
        valanceHeight: valance,
        separateValance: separateValance.requested
      })
    : Number(awning.projection) * dropMultiplier + mainDropAllowance + (separateValance.requested ? 0 : valance);
  const fabricDropRaw = fabricDropUnadjusted + fabricDropAdjustmentCm(awning);
  const fabricDrop = round1(fabricDropRaw);
  const rollTubeLength = round1(Number(awning.width) - discounts.roll);
  const structureLength = round1(Number(awning.width) - discounts.profile);
  const profileStockLength = pickBoxProfileLength('AMBAR BOX', lacado.suffix, structureLength);
  // El Ámbar no se fabrica en todos los lacados (en negro, perfil, tapas y soportes
  // están de baja) y el brazo PRT-07 tampoco existe en todas las salidas.
  const availabilityIssue = structureColor
    ? boxProfileIssue('AMBAR BOX', lacado.suffix, lacado.name, structureLength)
      || (!puntoRectoArmCode(lacado.suffix, awning.projection) ? `ÁMBAR BOX no válido: no hay brazo PRT-07 de ${awning.projection} cm en ${lacadoLabel(lacado.name)}.` : null)
    : null;
  // Tubo P701: el más corto que llegue (Q-A06); antes, siempre el de 600.
  const rollStockLength = shortestBar(P701_TUBE_LENGTHS, rollTubeLength);
  const fabricUsage = calculateFabricUsageBothWays({
    width: fabricWidth,
    drop: fabricDropRaw,
    units: awning.units,
    rollWidth: fabric?.width || 120,
    seamAllowanceCm: parameters.seamAllowanceCm,
    seamBaseCm: parameters.seamBaseCm
  });
  const overMaximum = Number(awning.width) > parameters.standardMaxWidth;
  const unsupportedProjection = ![80, 90, 100, 110, 120, 130, 140].includes(Number(awning.projection));
  if (availabilityIssue) diagnostics.push({ level: 'error', awningId: awning.id, message: availabilityIssue });
  const profileWarning = structureColor && !availabilityIssue ? boxProfileWarning('AMBAR BOX', lacado.suffix, lacado.name, structureLength) : null;
  if (profileWarning) diagnostics.push({ level: 'warn', awningId: awning.id, message: profileWarning });
  const valid = !availabilityIssue && missingFields.length === 0
    && Boolean(fabric)
    && separateValance.valid
    && Boolean(profileStockLength)
    && Boolean(rollStockLength)
    && (!overMaximum || modified)
    && (!unsupportedProjection || modified);

  if (fabricSelection && !fabric) diagnostics.push({ level: 'error', awningId: awning.id, message: `Tela no encontrada en el catálogo: "${fabricSelection}".` });
  appendSeparateValanceDiagnostic(diagnostics, awning, separateValance);
  if (missingFields.length) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `ÁMBAR BOX incompleto en OF ${awning.of}: falta ${missingFields.join(' y ')}.` });
  } else if (overMaximum && !modified) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `ÁMBAR BOX no válido: frente ${awning.width} cm supera el máximo estándar de ${parameters.standardMaxWidth} cm.` });
  } else if (unsupportedProjection && !modified) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `ÁMBAR BOX no válido: salida ${awning.projection} cm no está en la serie 80–140 cm.` });
  } else if (!profileStockLength || !rollStockLength) {
    diagnostics.push({ level: 'error', awningId: awning.id, message: `ÁMBAR BOX no válido: ningún largo de stock admite las piezas calculadas.` });
  } else if (modified) {
    diagnostics.push({ level: 'warn', awningId: awning.id, message: `Excepción técnica en OF ${awning.of}: reglas de ÁMBAR BOX modificadas.` });
  }
  if (verticalDrop) {
    diagnostics.push({
      level: 'warn',
      awningId: awning.id,
      message: `Bajada vertical 170° en OF ${awning.of}: corte de paño ${formatNumber(fabricDrop)} cm. Verificar la capacidad de enrolle según frente, tubo y tejido antes de fabricar.`
    });
  }

  const context = {
    awning, device, placement, lacado, fabric, separateValance, profileStockLength, rollStockLength,
    structureLength, rollTubeLength, fabricMl: fabricUsage.ml, motorPower: parameters.motorPower
  };
  return {
    of: awning.of,
    description: buildDescription(awning, {
      fabricWidth,
      fabricDrop,
      fabricMl: fabricUsage.ml,
      dropArmMode,
      separateValance: separateValance.requested
    }),
    materials: valid ? buildMaterials(context) : [],
    despiece: valid ? buildDespiece(context) : null,
    diagnostics,
    calculation: {
      model: 'AMBAR BOX', valid, minimumLine: 0,
      width: awning.width, projection: awning.projection,
      fabricWidth, fabricDrop, fabricUsageDrop: fabricDropRaw, fabricMl: fabricUsage.ml, fabricPanels: fabricUsage.panels,
      fabricRotated: fabricUsage.rotated,
      mainFabricMl: fabricUsage.ml, mainFabricPanels: fabricUsage.panels,
      fabricCode: fabric?.code || '', fabricDescription: fabric?.description || '',
      fabricRollWidth: fabric?.width || 120,
      ...separateValanceCalculation(separateValance),
      structureLength, rollTubeLength, stockLength: profileStockLength,
      profileStockLength, rollStockLength, placementGroup,
      motorPower: device === 'MOTOR' ? parameters.motorPower : '', armCount: 2,
      ambarFabricWidthDiscountCm: discounts.fabric,
      ambarRollDiscountCm: discounts.roll,
      ambarProfileDiscountCm: discounts.profile,
      ambarFabricDropMultiplier: verticalDrop ? 2 : dropMultiplier,
      ambarFabricDropAllowanceCm: verticalDrop ? verticalDropAllowance : dropAllowance,
      dropArmMode,
      dropArmAngle: verticalDrop ? 170 : null,
      dropArmVerticalAllowanceCm: verticalDropAllowance
    }
  };
}

function buildMaterials(context) {
  const { awning, device, placement, lacado, fabric, separateValance, profileStockLength, rollStockLength, fabricMl, motorPower } = context;
  const units = Math.max(1, Number(awning.units) || 1);
  const suffix = lacado.suffix;
  const materials = [
    line(supportReference(placement, suffix), units, supportName(placement)),
    line(`TURA70HG${rollStockLength}C`, units, 'TUBO DE ENROLLE P701'),
    line(tipBushing('P701').code, units, tipBushing('P701').description),
    line(suffix ? `PMICRB30${suffix}${profileStockLength}C` : '', units, 'KIT DE PERFILES ÁMBAR BOX'),
    // Las tapas solo existen en algunos lacados (en blanco, de baja desde 2021).
    line(ambarCapsExist(suffix) ? `TAPMICB300${suffix}` : '', units, 'KIT TAPAS ÁMBAR BOX'),
    line(suffix ? `BPRT07${suffix}${awning.projection}C` : '', units, 'JUEGO DE BRAZOS PRT07'),
    // Kit de montaje Microbox 300 (23 de 39 OF) y varillas al largo del perfil, la blanca
    // del mismo largo que la negra: se consumían y no se reservaban.
    line(suffix ? `KITMOMIC300M${suffix}` : '', units, 'KIT MONTAJE MICROBOX 300'),
    line('VARILLAVAINANEG5', round1(Math.ceil(Number(context.structureLength) || 0) / 100 * units), 'VARILLA VAINA NEGRA 4,5MM'),
    line('VARILLAVAINARBLA', round1(Math.ceil(Number(context.structureLength) || 0) / 100 * units), 'VARILLA VAINA RIGIDA 5,5 BLANCA')
  ].filter(Boolean);

  if (device === 'MOTOR') {
    const remote = resolveMotorRemote(awning.sensor);
    materials.push(
      line(`SUNILUSIO${motorPower.replace('/', '//')}`, units, `MOTOR SOMFY SUNILUS ${motorPower} IO`),
      line('SOPORTEUNVHIPRO', units, 'SOPORTE UNIVERSAL HIPRO'),
      line('RUEDAMOTHI68', units, 'RUEDA MOTRIZ CENTRADA HIPRO Ø68'),
      line('CORONACENMEC70', units, 'CORONA CENTRADA MECANIZADA TUBO Ø70'),
      { ...line(remote.code, units, remote.description), aggregation: 'max' }
    );
    const sensor = sensorMaterial(awning.sensor);
    if (sensor) materials.push({ ...sensor, quantity: units, aggregation: 'max' });
  } else {
    const height = Math.max(0, Number(awning.crankHeight) || 0);
    materials.push(
      line(`MANIVE${crankSuffix(lacado)}${height}C`, units, `MANIVELA LUXE ${lacado.crank} ${height}`),
      line(machineCode(lacado), units, `MÁQUINA MB-11 L-120 ${lacado.crank}`),
      line('CASMAQEJE5070MM', units, 'CASQUILLO MAQUINA EJE 50MM Ø70')
    );
  }
  if (fabric) materials.push(line(fabric.code, fabricMl, fabric.description));
  appendSeparateValanceMaterial(materials, separateValance);
  const wall = wallMaterial(awning.wallType, units);
  if (wall) materials.push(wall);
  return materials;
}

function buildDespiece(context) {
  const { awning, device, placement, lacado, profileStockLength, rollStockLength, structureLength, rollTubeLength, motorPower } = context;
  const units = Math.max(1, Number(awning.units) || 1);
  const suffix = lacado.suffix;
  const rows = [];
  const push = (_num, name, reference, rowUnits, length = null) => rows.push({ num: rows.length + 1, name, reference: reference || null, units: rowUnits, length });
  push(1, supportName(placement), supportReference(placement, suffix), units);
  push(2, 'TUBO DE ENROLLE P701', `TURA70HG${rollStockLength}C`, units, rollTubeLength);
  push(3, 'CASQUILLO PUNTA', tipBushing('P701').code, units);
  push(4, device === 'MAQUINA' ? 'KIT TORNILLOS FIJ. MAQ.' : 'KIT FIJACIÓN MOTOR', null, units);
  push(5, 'KIT DE PERFILES ÁMBAR BOX', suffix ? `PMICRB30${suffix}${profileStockLength}C` : null, units, structureLength);
  if (ambarCapsExist(suffix)) push(6, 'KIT TAPAS ÁMBAR BOX', `TAPMICB300${suffix}`, units);
  push(7, 'JUEGO DE BRAZOS PRT07', suffix ? `BPRT07${suffix}${awning.projection}C` : null, units, awning.projection);
  push(8, 'KIT MONTAJE MICROBOX 300', suffix ? `KITMOMIC300M${suffix}` : null, units);
  push(9, 'JUEGO DE TERMINALES', null, units);
  if (device === 'MOTOR') {
    const remote = resolveMotorRemote(awning.sensor);
    push(10, `MOTOR SOMFY SUNILUS ${motorPower} IO`, `SUNILUSIO${motorPower.replace('/', '//')}`, units);
    push(11, 'SOPORTE UNIVERSAL HIPRO', 'SOPORTEUNVHIPRO', units);
    push(12, 'CORONA CENTRADA MECANIZADA TUBO Ø70', 'CORONACENMEC70', units);
    push(13, 'RUEDA MOTRIZ CENTRADA HIPRO Ø68', 'RUEDAMOTHI68', units);
    push(21, remote.description, remote.code, units);
    const sensor = sensorMaterial(awning.sensor);
    if (sensor) push(22, sensor.description, sensor.code, units);
  } else {
    const height = Math.max(0, Number(awning.crankHeight) || 0);
    push(10, `MANIVELA LUXE ${lacado.crank} ${height}`, `MANIVE${crankSuffix(lacado)}${height}C`, units, height);
    push(11, `MÁQUINA MB-11 L-120 ${lacado.crank}`, machineCode(lacado), units);
    push(12, 'CASQUILLO MAQUINA EJE 50MM Ø70', 'CASMAQEJE5070MM', units);
  }
  const wallEntry = behaviorData.options.tiposPared.find((item) => item.pared === awning.wallType);
  const anchoring = wallEntry
    ? { name: wallEntry.tornilleria, reference: wallEntry.referencia || null, units: wallEntry.unidades * units }
    : null;
  return { rows, anchoring };
}

function supportReference(placement, suffix) {
  if (!suffix) return '';
  return placement === 'ENTRE PAREDES' ? `SOPENPAMB300${suffix}` : `SOPMICROBF/T${suffix}`;
}

function supportName(placement) {
  return placement === 'ENTRE PAREDES'
    ? 'JUEGO SOPORTES ÁMBAR BOX ENTRE PAREDES'
    : 'JUEGO SOPORTE ÁMBAR BOX FRONTAL-TECHO';
}

function sensorMaterial(value) {
  const sensor = String(value || '').trim().toUpperCase();
  if (sensor === 'MOVIMIENTO') return { code: 'EOLIS3DIO', description: 'EOLIS 3D WIREFREE IO' };
  if (sensor === 'EOLIS IO') return { code: 'EOLISSENSORIO', description: 'EOLIS SENSOR IO' };
  if (sensor === 'SOL') return { code: 'SUNISIIIO', description: 'SUNIS II IO' };
  return null;
}

function wallMaterial(wallType, units) {
  const wall = behaviorData.options.tiposPared.find((item) => item.pared === wallType);
  return wall?.referencia ? line(wall.referencia, wall.unidades * units, wall.tornilleria) : null;
}

function line(code, quantity, description) {
  return code ? { code, quantity, description } : null;
}

function normalizeDevice(value) {
  const clean = String(value || '').trim().toUpperCase();
  if (clean === 'MOTOR') return 'MOTOR';
  if (clean.includes('MAQ')) return 'MAQUINA';
  return '';
}

function normalizePlacement(value) {
  const clean = String(value || '').trim().toUpperCase();
  return ['FRONTAL', 'TECHO', 'ENTRE PAREDES'].includes(clean) ? clean : '';
}

function effectiveNumber(awning, field, fallback) { return effectiveOverride(awning, field, fallback); }


function buildDescription(awning, calculation) {
  const valance = Math.max(0, Number(awning.valanceHeight) || 0);
  const valanceText = valance > 0
    ? calculation.separateValance
      ? ` · bambalina en otra tela de ${valance + 5} cm, hecha de ${valance} cm`
      : ` · bambalina incluida de ${valance + 5} cm, hecha de ${valance} cm`
    : '';
  const verticalText = isVerticalDropArmMode(calculation.dropArmMode)
    ? ` · BAJADA VERTICAL 170° · corte ${formatNumber(calculation.fabricDrop)} cm`
    : '';
  return `Toldo ÁMBAR BOX ${awning.width}x${awning.projection} · tela ${formatNumber(calculation.fabricWidth)}x${formatNumber(calculation.fabricDrop)} · paño ${formatNumber(calculation.fabricMl)} ml${verticalText}${valanceText}`;
}

function round1(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10) / 10;
}
