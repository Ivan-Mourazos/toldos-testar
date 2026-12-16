// Configurador nuevo de la Antica (Iván, 16/12/2026; spec 2026-12-16-antica-configurador).
// Sustituye a las seis «configuraciones Antica». Un toldo guardado con la configuración
// antigua (anticaVariant) sigue con su regla de siempre hasta que se edita.
import { ANTICA_TUBE_33_VARIANT, ANTICA_TUBE_42_VARIANT } from './anticaParameters.js';
import { normalizeAnticaVariant } from './anticaRules.js';

/** Aumentos de la caída de tela, en cm. */
export const ANTICA_DROP = Object.freeze({
  rollWrapCm: 40, // enrolle en el tubo
  loadTubeEntryCm: 15, // entrada del tubo de carga
  lowerMoreCm: 15, // bajar más de 90°
  counterweightCm: 6, // contrapeso, si la bamba es de la misma tela
  separateValanceExtraCm: 5 // tira de bamba de otra tela: alto + 5
});

export const anticaSupports = Object.freeze(['3 AGUJEROS', 'OTRO']);
export const anticaLoadTubes = Object.freeze(['50X30', '30X10', 'REDONDO']);

export function isLegacyAnticaConfig(awning = {}) {
  return Boolean(normalizeAnticaVariant(awning.anticaVariant));
}

/** Nombre del tubo de carga para textos: «50×30», «30×10», «Ø42». Vacío si falta. */
export function anticaLoadTubeLabel(awning = {}) {
  if (awning.anticaLoadTube === '50X30') return '50×30';
  if (awning.anticaLoadTube === '30X10') return '30×10';
  const diameter = Number(awning.anticaTubeDiameterMm);
  if (awning.anticaLoadTube === 'REDONDO' && diameter > 0) return `Ø${formatCm(diameter)}`;
  return '';
}

export function anticaHasCounterweight(awning = {}) {
  return Number(awning.valanceHeight) > 0 && awning.anticaCounterweight === 'SI';
}

/** Lo que falta del configurador, con la clave del campo y su nombre en el aviso. */
export function anticaMissingConfig(awning = {}) {
  const full = String(awning.model || '').toUpperCase() === 'ANTICA';
  const missing = [];
  if (full && !anticaSupports.includes(awning.anticaSupport)) missing.push(['anticaSupport', 'soporte']);
  if (full && !(Number(awning.anticaSupportHeight) > 0)) missing.push(['anticaSupportHeight', 'altura soporte-brazo']);
  if (!anticaLoadTubes.includes(awning.anticaLoadTube)) missing.push(['anticaLoadTube', 'tubo de carga']);
  else if (awning.anticaLoadTube === 'REDONDO' && !(Number(awning.anticaTubeDiameterMm) > 0)) missing.push(['anticaTubeDiameterMm', 'Ø del tubo']);
  if (Number(awning.valanceHeight) > 0 && !['SI', 'NO'].includes(awning.anticaCounterweight)) missing.push(['anticaCounterweight', 'contrapeso']);
  return missing;
}

/**
 * Caída de la tela principal de una Antica nueva, sumando por sumando (sin el ajuste de
 * la tarjeta, que se suma aparte como en el resto de modelos).
 * @returns {{ label: string, cm: number }[]}
 */
export function anticaDropParts(awning = {}, { separateValance = false } = {}) {
  const projection = Math.max(0, Number(awning.projection) || 0);
  const supportHeight = Math.max(0, Number(awning.anticaSupportHeight) || 0);
  const valanceHeight = Math.max(0, Number(awning.valanceHeight) || 0);
  const sameValance = valanceHeight > 0 && !separateValance;
  const parts = [
    { label: 'diagonal', cm: Math.hypot(projection, supportHeight) },
    { label: 'enrolle', cm: ANTICA_DROP.rollWrapCm },
    { label: 'E.T.', cm: ANTICA_DROP.loadTubeEntryCm }
  ];
  if (awning.anticaLowerMore !== false) parts.push({ label: 'bajar más', cm: ANTICA_DROP.lowerMoreCm });
  if (sameValance && anticaHasCounterweight(awning)) parts.push({ label: 'contrapeso', cm: ANTICA_DROP.counterweightCm });
  if (sameValance) parts.push({ label: 'bamba', cm: valanceHeight });
  return parts;
}

/** Tira de bamba de otra tela: alto + 5, y + 6 si lleva contrapeso. */
export function anticaSeparateValanceDrop(awning = {}) {
  const valanceHeight = Math.max(0, Number(awning.valanceHeight) || 0);
  if (!valanceHeight) return 0;
  return valanceHeight + ANTICA_DROP.separateValanceExtraCm + (anticaHasCounterweight(awning) ? ANTICA_DROP.counterweightCm : 0);
}

/**
 * Al darle a Editar, un toldo guardado con la configuración antigua pasa al configurador
 * nuevo con lo que se deduce sin dudas; lo demás queda como dato que falta.
 */
export function anticaConfigFromLegacy(awning) {
  const model = String(awning?.model || '').toUpperCase();
  if ((model !== 'ANTICA' && model !== 'CAMBIO ANTICA') || !isLegacyAnticaConfig(awning)) return awning;
  const variant = normalizeAnticaVariant(awning.anticaVariant);
  const deduced = {
    [ANTICA_TUBE_33_VARIANT]: { anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 33 },
    [ANTICA_TUBE_42_VARIANT]: { anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 42 },
    'TUBO 50X30 CONTRAPESO': { anticaLoadTube: '50X30', anticaCounterweight: 'SI' },
    'TUBO 50X30 SIN BAMBA': { anticaLoadTube: '50X30' },
    'TUBO 30X10 CON BAMBA': { anticaLoadTube: '30X10', anticaCounterweight: 'NO' },
    'SOPORTE FIJO 3 AGUJEROS': { anticaSupport: '3 AGUJEROS' }
  }[variant] || {};
  return {
    ...awning,
    anticaVariant: '',
    anticaMeasurementMode: '',
    anticaSupport: '',
    anticaLoadTube: '',
    anticaTubeDiameterMm: null,
    anticaCounterweight: '',
    anticaLowerMore: true,
    ...deduced
  };
}

function formatCm(value) {
  return Number(value).toLocaleString('es-ES', { maximumFractionDigits: 1 });
}
