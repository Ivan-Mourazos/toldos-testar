import { curtainEtFields } from './curtainEtTube.js';
// Los metros de las bambalinas que se cortan en la máquina (PVC o Soltis): la suelta y la bamba en otra tela. La
// máquina las pone enteras a lo largo del rollo, unas encima de otras, y no partidas en paños atravesados como el
// Excel (Iván, 01/12/2026, AR2605832: el planteamiento pedía 1 ML y el corte gasta 4,04). El acrílico sigue igual.
import { letraToldo } from './awningCompleteness.js';
import { ajustesDeBastillas, formaBambalina } from './corteLona/bambalina.js';
import { cortePedido } from './corteLona/colocacion.js';
import { corteReadiness, motivoCorteManual, telaConCorte } from './corteReadiness.js';
import { normalizeCurtainConfiguration } from './curtainConfiguration.js';
import { resolveFabric } from './fabricCatalog.js';
import { formatNumber } from './math.js';

/** Devuelve los bloques con los metros del corte en sus tiras. Cada tela se coloca junta, con todas las OF. */
export function aplicarMetrosDeTiras(order, ofs) {
  const grupos = new Map();
  ofs.forEach((bloque, indice) => {
    const tira = tiraDeMaquina(order, bloque);
    if (!tira) return;
    const clave = `${tira.codigo}|${tira.toldo.anchoRollo}`;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push({ ...tira, indice });
  });
  const resultado = [...ofs];
  for (const tiras of grupos.values()) {
    let corte;
    // Lo que la máquina no puede cortar se queda con la cuenta de siempre; el aviso lo da el corte.
    try { corte = cortePedido(tiras.map((t) => t.toldo)); } catch { continue; }
    const metros = repartir(Math.ceil(corte.largo / 10 - 1e-6), corte.piezas.map(({ piezas, unidades }) =>
      unidades * piezas.reduce((suma, p) => suma + p.largo * p.alto, 0)));
    tiras.forEach(({ indice, suelta }, i) => {
      resultado[indice] = conMetros(resultado[indice], suelta, metros[i] / 100);
    });
  }
  return resultado;
}

function tiraDeMaquina(order, bloque) {
  const awning = order.awnings[bloque.awningIndex];
  const c = bloque.calculation;
  // Con reserva calculada vale aunque falte algún dato: un toldo incompleto enseña los metros que tendrá al completarlo.
  if (!awning || c?.reservedFabricMl === undefined || !corteReadiness(awning.model).ready || motivoCorteManual(awning)) return null;
  const tela = resolveFabric(order.sameFabric ? order.fabric : awning.fabric);
  if (!telaConCorte(tela)) return null;
  const suelta = awning.model === 'BAMBALINA';
  if (!suelta && !(awning.hasValance && awning.valanceFabric && c.valanceFabricCode)) return null;
  const telaTira = suelta ? tela : resolveFabric(awning.valanceFabric);
  if (!telaConCorte(telaTira)) return null;
  return {
    suelta,
    codigo: suelta ? c.fabricCode : c.valanceFabricCode,
    toldo: {
      letra: letraToldo(awning, bloque.awningIndex), of: bloque.of, modelo: awning.model, soloBamba: true,
      frenteTela: c.fabricWidth, caidaTela: c.fabricDrop, anchoRollo: suelta ? c.fabricRollWidth : telaTira.width,
      bamba: Number(awning.valanceHeight), onda: formaBambalina(awning.valanceCurve), unidades: Number(awning.units),
      ajustes: suelta ? ajustesDeBastillas(awning.bambaBastillas) : {},
      cortina: { ...curtainEtFields(awning), abajo: normalizeCurtainConfiguration(awning).curtainBottomFinish === 'ET' ? 'ET' : 'VARILLA' }
    }
  };
}

/** Reparte los cm según la lona de cada tira, sin perder ninguno: la suma es siempre el largo del corte. */
function repartir(cm, pesos) {
  const total = pesos.reduce((a, b) => a + b, 0);
  let acumulado = 0, dado = 0;
  return pesos.map((peso) => {
    acumulado += peso;
    const hasta = Math.round(cm * acumulado / total);
    const parte = hasta - dado;
    dado = hasta;
    return parte;
  });
}

function conMetros(bloque, suelta, ml) {
  const c = bloque.calculation;
  const suma = (a, b) => Math.round(((Number(a) || 0) + (Number(b) || 0)) * 100) / 100;
  const esBamba = (linea) => String(linea.description || '').trim().endsWith('· BAMBA');
  return {
    ...bloque,
    description: suelta
      ? bloque.description.replace(/ · [\d.,]+ ml$/, () => ` · ${formatNumber(ml)} ml`)
      : bloque.description.replace(/( · bamba \S+ )[\d.,]+ ml/, (_, antes) => `${antes}${formatNumber(ml)} ml`),
    materials: bloque.materials.map((linea) => (suelta || esBamba(linea) ? { ...linea, quantity: ml } : linea)),
    calculation: {
      ...c,
      metrosDelCorte: true,
      ...(suelta
        // Con los metros del corte manda cómo la colocó el corte, no la tela girada del cálculo.
        ? { fabricMl: ml, mainFabricMl: ml, totalFabricMl: ml, fabricPanels: 1, mainFabricPanels: 1, fabricRotated: false,
          reservedFabricMl: ml, reservedFabricPanels: 1, totalReservedFabricMl: ml }
        : { valanceFabricMl: ml, valanceFabricPanels: 1, valanceFabricRotated: false, reservedValanceFabricMl: ml, reservedValanceFabricPanels: 1,
          totalFabricMl: suma(c.mainFabricMl ?? c.fabricMl, ml), totalReservedFabricMl: suma(c.reservedFabricMl, ml) })
    }
  };
}
