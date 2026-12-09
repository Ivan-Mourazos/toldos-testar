export const CIERRES_PUERTA_LATERAL = {
  cremallera6: "Cremallera del 6",
  cremallera9: "Cremallera del 9",
  velcro: "Velcro",
  recogida: "Solo recogida",
} as const;

export type CierrePuertaLateral = keyof typeof CIERRES_PUERTA_LATERAL;
export const esCierrePuertaLateral = (valor: string): valor is CierrePuertaLateral =>
  Object.hasOwn(CIERRES_PUERTA_LATERAL, valor);
export interface PuertaLateralInput {
  lado?: "derecho" | "izquierdo";
  desde?: "delante" | "detras";
  distancia?: number;
  ancho?: number;
  alto?: number;
  cierre?: CierrePuertaLateral;
}

export interface PuertaLateral extends Required<Omit<PuertaLateralInput, "cierre">> {
  cierre?: CierrePuertaLateral;
  /** Distancias desde delante en la lona hecha, en cm. */
  inicio: number;
  fin: number;
}

export function erroresPuertaLateral(p: PuertaLateralInput, largo: number, altoPared: number) {
  const errores: { campo: string; mensaje: string }[] = [];
  const agregar = (campo: string, mensaje: string) => errores.push({ campo: `puertaLateral.${campo}`, mensaje });
  if (p.lado !== "derecho" && p.lado !== "izquierdo") agregar("lado", "Elige el lateral de la puerta visto desde atrás.");
  if (p.desde !== "delante" && p.desde !== "detras") agregar("desde", "Elige desde qué esquina se mide la puerta.");
  if (!(Number.isFinite(p.distancia) && p.distancia! > 0)) agregar("distancia", "Introduce una distancia a la esquina mayor que cero.");
  if (!(Number.isFinite(p.ancho) && p.ancho! > 0)) agregar("ancho", "Introduce un ancho de puerta mayor que cero.");
  else if (p.distancia != null && p.distancia + p.ancho! > largo + 1e-8) agregar("ancho", "La puerta y su distancia a la esquina superan el largo de la lona terminada.");
  if (!(Number.isFinite(p.alto) && p.alto! > 0)) agregar("alto", "Introduce un alto de puerta mayor que cero.");
  else if (p.alto! > altoPared + 1e-8) agregar("alto", "La puerta supera el alto de la pared sin las aguas.");
  if (p.cierre !== undefined && !esCierrePuertaLateral(p.cierre)) agregar("cierre", "Elige un cierre de puerta válido.");
  return errores;
}

export function calcularPuertaLateral(p: PuertaLateralInput | undefined, largo: number, altoPared: number): PuertaLateral | undefined {
  if (!p || erroresPuertaLateral(p, largo, altoPared).length) return;
  const { lado, desde, distancia, ancho, alto, cierre } = p;
  const inicio = desde === "detras" ? largo - distancia! - ancho! : distancia!;
  return { lado: lado!, desde: desde!, distancia: distancia!, ancho: ancho!, alto: alto!, cierre, inicio, fin: inicio + ancho! };
}

export const cierrePuertaLateral = (p: PuertaLateralInput) =>
  p.cierre ? CIERRES_PUERTA_LATERAL[p.cierre] : "Cierre pendiente";
