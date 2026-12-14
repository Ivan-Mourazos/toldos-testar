import { resolveFabric } from './fabricCatalog.js';
import { faldonCortaConDisco, telaValidaFaldon } from './corteReadiness.js';
import { roundFabricMeters } from './reservationFabrics.js';
import { avisoCentroACentro, avisosDiagonales, normalizeFaldon, faldonIssues } from './faldonConfiguration.js';
import { bordeDeLado, geometriaFaldon } from './faldonGeometria.js';
import { colocarEnColumnas } from './corteLona/colocacion.js';
import { anchosCristal } from './corteLona/cristal.js';

export { normalizeFaldon, faldonIssues } from './faldonConfiguration.js';
const CRISTALES_FALDON = {
  137: { code: 'CRISTATP137650', ancho: 137, description: 'CRISTAL 650 MICRAS 137' },
  140: { code: 'CRISTATP140650', ancho: 140, description: 'CRISTAL 650 MICRAS 140' }
};
export const cristalFaldon = (ancho = 140) => CRISTALES_FALDON[ancho] ?? CRISTALES_FALDON[140];
export const esCristalFaldon = (code) => Object.values(CRISTALES_FALDON).some(cristal => cristal.code === code);
const EMPATE_CM = 2;

export const faldonCortaFleje = (fabric) => faldonCortaConDisco(fabric) && !/^SOLTIS\b/i.test(fabric.material);
const panosFaldon = (ancho, rollo) => Math.ceil(ancho / (rollo - EMPATE_CM) - 1e-9);

/** Iván, 09/12/2026: el taller empata en vertical; la oficina no parte la pieza. */
export function mlTelaFaldon(caja, anchoRolloCm) {
  return roundFabricMeters(panosFaldon(caja.ancho, anchoRolloCm) * caja.alto / 100);
}

export function mlCristalFaldon(cristal, rollo = 140) {
  const { ancho, alto } = cristal;
  const tramos = anchosCristal(ancho, alto, rollo);
  const largo = alto <= rollo ? ancho : tramos.length * alto;
  return roundFabricMeters(largo / 100);
}

/** Consumo del mismo rollo, con los cuerpos en paños verticales y las sueltas por su largo. */
function largoDeSueltas(consumos, rollo) {
  if (!consumos.some(c => c.piezas.length)) return 0;
  const retales = consumos.flatMap(({ caja, panos, unidades }) =>
    Array.from({ length: unidades }, () => ({ ancho: panos * (rollo - EMPATE_CM) - caja.ancho, largo: caja.alto })))
    .filter(r => r.ancho > 1e-8);
  const sueltas = consumos.flatMap(({ piezas, unidades }) => Array.from({ length: unidades }, () => piezas).flat());
  // Se prueban primero las piezas más largas y, como alternativa, las más anchas.
  const largo = (orden) => {
    const libres = retales.map(r => ({ ...r }));
    const pendientes = orden.filter(({ largo, ancho }) => {
      const hueco = libres.filter(r => r.largo + 1e-8 >= largo && r.ancho + 1e-8 >= ancho)
        .sort((a, b) => a.ancho - b.ancho || a.largo - b.largo)[0];
      if (!hueco) return true;
      // Ocupa una calle del retal. Lo que queda al final de la calle también es aprovechable.
      libres.push({ ancho, largo: hueco.largo - largo });
      hueco.ancho -= ancho;
      return false;
    });
    const columnas = colocarEnColumnas(pendientes.map(p => ({ largo: p.largo * 10, alto: p.ancho * 10 })),
      rollo * 10, { permitirGiro: false });
    return columnas.reduce((max, p) => Math.max(max, p.x + p.ancho), 0) / 10;
  };
  return Math.min(largo([...sueltas].sort((a, b) => b.largo - a.largo || b.ancho - a.ancho)),
    largo([...sueltas].sort((a, b) => b.ancho - a.ancho || b.largo - a.largo)));
}

function metrosDeLaOf(consumos) {
  const rollos = new Map();
  for (const consumo of consumos) {
    const { rollo } = consumo;
    if (!rollos.has(rollo)) rollos.set(rollo, []);
    rollos.get(rollo).push(consumo);
  }
  const totalCuerpos = consumos.reduce((sum, c) => sum + c.cmCuerpo, 0);
  let cm = totalCuerpos;
  for (const [rollo, grupo] of rollos) cm += largoDeSueltas(grupo, rollo);
  const total = roundFabricMeters(cm / 100);
  // Reparte la reserva ya redondeada según la tela de cada cuerpo, al céntimo de metro.
  let acumulado = 0, dado = 0;
  return consumos.map(({ cmCuerpo }, i) => {
    acumulado += cmCuerpo;
    const hasta = i === consumos.length - 1 ? total * 100 : Math.round(total * 100 * acumulado / totalCuerpos);
    const parte = (hasta - dado) / 100;
    dado = hasta;
    return parte;
  });
}

/** Agrupa solo los faldones, por OF y referencia de tela, y devuelve los metros por tarjeta. */
export function aplicarReservaFaldones(ofs, consumos) {
  const grupos = new Map();
  for (const [indice, consumo] of consumos) {
    const bloque = ofs[indice];
    const clave = JSON.stringify([bloque.of, bloque.calculation.fabricCode, bloque.calculation.valid ? null : indice]);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push({ indice, consumo });
  }
  const resultado = [...ofs];
  for (const grupo of grupos.values()) {
    const metros = metrosDeLaOf(grupo.map(g => g.consumo));
    grupo.forEach(({ indice }, i) => {
      const bloque = ofs[indice], c = bloque.calculation, ml = metros[i];
      resultado[indice] = {
        ...bloque,
        materials: bloque.materials.map(m => m.code === c.fabricCode ? { ...m, quantity: ml } : m),
        calculation: { ...c, fabricMl: ml, totalFabricMl: ml, mainFabricMl: ml, reservedFabricMl: ml, totalReservedFabricMl: ml }
      };
    });
  }
  return resultado;
}

export function calculateFaldon({ order, awning, diferirReservaFaldon = false }) {
  const f = normalizeFaldon(awning.faldon), fabric = resolveFabric(order.sameFabric !== false ? order.fabric : awning.fabric);
  const diagnostics = [], error = (message) => diagnostics.push({ level: 'error', awningId: awning.id, message });
  if (!telaValidaFaldon(fabric)) error('Elige una tela acrílica, PVC o Soltis del catálogo para el faldón.');
  const issues = faldonIssues(f);
  if (issues.length) error(`FALDÓN incompleto en OF ${awning.of}: indica ${issues.map((i) => i.label).join(', ')}.`);
  const materials = [];
  let g = null, ml = 0, consumoFaldon;
  if (!diagnostics.length && fabric.width > EMPATE_CM) {
    g = geometriaFaldon(f, { esPvc: faldonCortaConDisco(fabric) });
  }
  if (g) {
    const uds = Number(awning.units) || 1;
    const panos = panosFaldon(g.caja.ancho, fabric.width);
    const piezas = faldonCortaFleje(fabric) ? g.flejes : [];
    consumoFaldon = { caja: g.caja, panos, unidades: uds, rollo: fabric.width, piezas, cmCuerpo: uds * panos * g.caja.alto };
    if (!diferirReservaFaldon) [ml] = metrosDeLaOf([consumoFaldon]);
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
    }, g.ollaosTiras);
    if (ollaos) materials.push({ code: 'OLLAOLPN14', quantity: ollaos * (Number(awning.units) || 1), description: 'OLLAO :LATON PULIDO :N14' });
  } else if (!diagnostics.length) {
    error('Indica un ancho de rollo válido para el faldón.');
  }
  const aviso = avisoCentroACentro(f);
  for (const message of [aviso, ...avisosDiagonales(f), ...(g?.avisosEncuentro ?? [])].filter(Boolean)) {
    diagnostics.push({ level: 'warn', awningId: awning.id, message });
  }
  const ancho = g?.caja.ancho ?? 0, alto = g?.caja.alto ?? 0;
  return { of: awning.of, description: `FALDÓN ${f.tipo}${f.mano ? ` ${f.mano}` : ''}`, materials, despiece: null, diagnostics, consumoFaldon,
    calculation: { model: awning.model, valid: Boolean(g), minimumLine: 0,
      width: ancho, projection: alto, fabricWidth: ancho, fabricDrop: alto, fabricRollWidth: fabric?.width || 0,
      fabricCode: fabric?.code || '', fabricDescription: fabric?.description || '', fabricMl: ml, totalFabricMl: ml,
      mainFabricMl: ml, fabricPanels: 1, mainFabricPanels: 1, valanceFabricCode: '', valanceFabricDescription: '',
      valanceFabricWidth: 0, valanceFabricMl: 0, valanceFabricPanels: 0, valanceDrop: 0, structureLength: 0, stockLength: 0,
      reservedFabricMl: ml, totalReservedFabricMl: ml } };
}
