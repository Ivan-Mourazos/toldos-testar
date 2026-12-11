import { resolveFabric } from './fabricCatalog.js';
import { faldonCortaConDisco, telaValidaFaldon } from './corteReadiness.js';
import { roundFabricMeters } from './reservationFabrics.js';
import { avisoCentroACentro, normalizeFaldon, faldonIssues } from './faldonConfiguration.js';
import { bordeDeLado, geometriaFaldon } from './faldonGeometria.js';
import { anchosCristal } from './corteLona/cristal.js';

export { normalizeFaldon, faldonIssues } from './faldonConfiguration.js';
const CRISTALES_FALDON = {
  137: { code: 'CRISTATP137650', ancho: 137, description: 'CRISTAL 650 MICRAS 137' },
  140: { code: 'CRISTATP140650', ancho: 140, description: 'CRISTAL 650 MICRAS 140' }
};
export const cristalFaldon = (ancho = 140) => CRISTALES_FALDON[ancho] ?? CRISTALES_FALDON[140];
export const esCristalFaldon = (code) => Object.values(CRISTALES_FALDON).some(cristal => cristal.code === code);
const EMPATE_CM = 2;

/** Iván, 09/12/2026: el taller empata en vertical; la oficina no parte la pieza. */
export function mlTelaFaldon(caja, anchoRolloCm) {
  const panos = Math.ceil(caja.ancho / (anchoRolloCm - EMPATE_CM) - 1e-9);
  return roundFabricMeters(panos * caja.alto / 100);
}

export function mlCristalFaldon(cristal, rollo = 140) {
  const { ancho, alto } = cristal;
  const tramos = anchosCristal(ancho, alto, rollo);
  const largo = alto <= rollo ? ancho : tramos.length * alto;
  return roundFabricMeters(largo / 100);
}

export function calculateFaldon({ order, awning }) {
  const f = normalizeFaldon(awning.faldon), fabric = resolveFabric(order.sameFabric !== false ? order.fabric : awning.fabric);
  const diagnostics = [], error = (message) => diagnostics.push({ level: 'error', awningId: awning.id, message });
  if (!telaValidaFaldon(fabric)) error('Elige una tela acrílica, PVC o Soltis del catálogo para el faldón.');
  const issues = faldonIssues(f);
  if (issues.length) error(`FALDÓN incompleto en OF ${awning.of}: indica ${issues.map((i) => i.label).join(', ')}.`);
  const materials = [];
  let g = null, ml = 0;
  if (!diagnostics.length && fabric.width > EMPATE_CM) {
    g = geometriaFaldon(f, { esPvc: faldonCortaConDisco(fabric) });
    if (g.tiras.some(tira => !tira.ollaos.length || !(tira.largo > 0) || tira.ancho > fabric.width - EMPATE_CM)) {
      error('Revisa el largo, el paso de ollaos y que el ancho de las tiras quepa en el rollo.');
      g = null;
    }
  }
  if (g) {
    const uds = Number(awning.units) || 1;
    ml = (mlTelaFaldon(g.caja, fabric.width) + g.tiras.reduce((total, tira) =>
      total + mlTelaFaldon({ ancho: tira.ancho, alto: tira.largo }, fabric.width), 0)) * uds;
    materials.push({ code: fabric.code, quantity: ml, description: fabric.description });
    if (g.cristal) {
      const cristal = cristalFaldon(f.ventana.rolloCristal);
      materials.push({ code: cristal.code, quantity: mlCristalFaldon(g.cristal, cristal.ancho) * uds, description: cristal.description });
    }
  }
  if (g) {
    // OLLAOLPN14 aparece en las imputaciones de faldones (AR2602384 A).
    const lados = ['abajo', 'derecha', 'arriba', 'izquierda'];
    const ollaos = lados.reduce((cantidad, lado, i) => {
      const remate = f.remates[bordeDeLado(f, lado)];
      if (remate.tipo !== 'BN_OLLAOS' || !(remate.pasoOllaos > 0)) return cantidad;
      const [x1, y1] = g.terminado[i];
      const [x2, y2] = g.terminado[(i + 1) % lados.length];
      const entreExtremos = Math.max(0, Math.hypot(x2 - x1, y2 - y1) - 40);
      return cantidad + Math.ceil(entreExtremos / remate.pasoOllaos) + 1;
    }, g.tiras.reduce((total, tira) => total + tira.ollaos.length, 0));
    if (ollaos) materials.push({ code: 'OLLAOLPN14', quantity: ollaos * (Number(awning.units) || 1), description: 'OLLAO :LATON PULIDO :N14' });
  } else if (!diagnostics.length) {
    error('Indica un ancho de rollo válido para el faldón.');
  }
  const aviso = avisoCentroACentro(f);
  for (const message of [aviso, ...(g?.avisosEncuentro ?? [])].filter(Boolean)) {
    diagnostics.push({ level: 'warn', awningId: awning.id, message });
  }
  const ancho = g?.caja.ancho ?? 0, alto = g?.caja.alto ?? 0;
  return { of: awning.of, description: `FALDÓN ${f.tipo}${f.mano ? ` ${f.mano}` : ''}`, materials, despiece: null, diagnostics,
    calculation: { model: awning.model, valid: Boolean(g), minimumLine: 0,
      width: ancho, projection: alto, fabricWidth: ancho, fabricDrop: alto, fabricRollWidth: fabric?.width || 0,
      fabricCode: fabric?.code || '', fabricDescription: fabric?.description || '', fabricMl: ml, totalFabricMl: ml,
      mainFabricMl: ml, fabricPanels: 1, mainFabricPanels: 1, valanceFabricCode: '', valanceFabricDescription: '',
      valanceFabricWidth: 0, valanceFabricMl: 0, valanceFabricPanels: 0, valanceDrop: 0, structureLength: 0, stockLength: 0,
      reservedFabricMl: ml, totalReservedFabricMl: ml } };
}
