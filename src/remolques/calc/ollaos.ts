import { excelRound } from "./redondeo.ts";
import type { CalcParams } from "./params.ts";

/** "" = sin elegir. «SEGUN GANCHOS»: el pedido trae los ganchos y los ollaos van entre ellos.
 *  «SIN OLLAOS»: no lleva ninguno, que es una decisión distinta de no haber elegido. */
export type ModoOllaos = "REPARTIDOS" | "SEGUN SE INDICA" | "SEGUN GANCHOS" | "SIN OLLAOS" | "";

/** Posiciones por lado, con el convenio de siempre: delante y detrás de izquierda a derecha,
 *  laterales de atrás a delante. */
export interface RepartoLados { laterales: number[]; atras: number[]; delante: number[] }

export const sinPosiciones = (): RepartoLados => ({ laterales: [], atras: [], delante: [] });

export interface EjeOllaos { n: number; dist: number; posiciones: number[] }
export interface OllaosResult { largo: EjeOllaos; ancho: EjeOllaos; anchoAtras: EjeOllaos }

/** Sin tope de posiciones, una errata como «0,01» pediría 100.000 ollaos y colgaría la pantalla. */
export const PASO_MINIMO_OLLAOS = 1;

function eje(medida: number, paso: number, params: CalcParams, primerOllao?: number): EjeOllaos {
  if (!Number.isFinite(medida) || !Number.isFinite(paso) || !(medida > 0) || paso < PASO_MINIMO_OLLAOS) return { n: 0, dist: 0, posiciones: [] };
  const primero = primerOllao ?? params.primerOllao;
  const ultimo = medida - primero;
  const recorrido = ultimo - primero;
  if (!(recorrido > 0)) return { n: 0, dist: 0, posiciones: [] };
  // Se fijan exactamente el primer y el último ollao; los intermedios se
  // reparten uniformemente buscando el paso objetivo indicado por producción.
  // El Excel histórico cuenta los intervalos con la medida entera (primero a 2,5 del borde). Se
  // conserva ese margen pero sobre el tramo útil: con el primero lejos del borde, la medida entera
  // metía un ollao de más y encogía el paso (AR2605947: primero a 20 y paso 32 en 202 daba
  // 7 ollaos a 27 en vez de 6 a 32,4). Con el primero a 2,5 sale lo mismo que en el Excel.
  const intervalos = Math.max(1, excelRound((recorrido + 2 * params.primerOllao) / paso, 0));
  const distanciaExacta = recorrido / intervalos;
  const n = intervalos + 1;
  const posiciones = Array.from(
    { length: n },
    (_, indice) => excelRound(primero + distanciaExacta * indice, 1),
  );
  const dist = excelRound(distanciaExacta, 1);
  return { n, dist, posiciones };
}

export function calcOllaos(
  medidaLargo: number, medidaAncho: number, paso: number, params: CalcParams,
  /** Distancia del primer (y último) ollao al borde; si falta, la de los parámetros. */
  primerOllao?: number,
  /** Ancho trasero hecho (remolque sesgado); si falta, igual al delantero. */
  medidaAnchoAtras?: number,
  /** Paso de las cabezas; ausente = el mismo que en los laterales. */
  pasoCabezas: number = paso,
  /** Primer ollao de las cabezas; ausente = el mismo que en los laterales. */
  primerCabezas: number | undefined = primerOllao,
): OllaosResult {
  const ancho = eje(medidaAncho, pasoCabezas, params, primerCabezas);
  return {
    largo: eje(medidaLargo, paso, params, primerOllao),
    ancho,
    anchoAtras: medidaAnchoAtras != null && medidaAnchoAtras !== medidaAncho
      ? eje(medidaAnchoAtras, pasoCabezas, params, primerCabezas)
      : ancho,
  };
}
