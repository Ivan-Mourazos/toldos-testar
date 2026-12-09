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
  solapas?: { largo?: number; ancho?: number };
  anchoVelcro?: number;
  colorVelcro?: string;
}

export type PuertaLateral = PuertaLateralInput & Required<Pick<PuertaLateralInput, "lado" | "desde" | "distancia" | "ancho" | "alto">> & {
  /** Distancias desde delante en la lona hecha, en cm. */
  inicio: number;
  fin: number;
};

// AR2604569 y AR2602777 (plano de ganado). El pedido puede indicar otro.
export const VELCRO_PUERTA_POR_DEFECTO = { anchoVelcro: 5, colorVelcro: "Blanco" };
export const AVISO_VELCRO_PUERTA = "Indica el ancho y el color del velcro de la puerta.";

// Santaballa AR2602777: corte de 60 × 12,5 para una jamba de 55 (+5), doblez de 0,5 por borde.
// AR2600267 dio +3,5 de largo. El ganado de Jebla (AR2605060) dobla 1 cm por borde.
export const DOBLEZ_SOLAPA_PUERTA = 0.5;
export function medidasSolapasPuerta(p: PuertaLateralInput) {
  const doblezAmbosBordes = 2 * DOBLEZ_SOLAPA_PUERTA;
  return {
    largo: p.solapas?.largo ?? (p.alto == null ? 0 : p.alto + 5 - doblezAmbosBordes),
    ancho: p.solapas?.ancho ?? 12.5 - doblezAmbosBordes,
  };
}

export function textoVelcroPuerta(p: PuertaLateralInput) {
  const color = typeof p.colorVelcro === "string" ? p.colorVelcro.trim().replace(/\s+/g, " ") : "";
  return color && Number.isFinite(p.anchoVelcro) && p.anchoVelcro! > 0
    ? `Velcro ${color.toLocaleLowerCase("es-ES")} de ${p.anchoVelcro!.toLocaleString("es-ES")} cm` : null;
}

// Las dos hojas se cosen en lados opuestos para proteger la entrada de aire.
// Ambos blandos quedan en las solapas, como en el plano de AR2601847.
export const SOLAPAS_PUERTA_VELCRO = [
  { numero: 1, extremo: "Detrás", coser: "puerta", pegar: "lona" },
  { numero: 2, extremo: "Delante", coser: "lona", pegar: "puerta" },
] as const;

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
  if (p.cierre === "velcro") {
    const medidas = medidasSolapasPuerta(p);
    if (!(Number.isFinite(medidas.largo) && medidas.largo > 0)) agregar("solapas.largo", "Introduce el largo terminado de las solapas.");
    if (!(Number.isFinite(medidas.ancho) && medidas.ancho > 0)) agregar("solapas.ancho", "Introduce el ancho terminado de las solapas.");
  }
  return errores;
}

export function calcularPuertaLateral(p: PuertaLateralInput | undefined, largo: number, altoPared: number): PuertaLateral | undefined {
  if (!p || erroresPuertaLateral(p, largo, altoPared).length) return;
  const { lado, desde, distancia, ancho, alto } = p;
  const inicio = desde === "detras" ? largo - distancia! - ancho! : distancia!;
  return { ...p, lado: lado!, desde: desde!, distancia: distancia!, ancho: ancho!, alto: alto!, inicio, fin: inicio + ancho! };
}

export const cierrePuertaLateral = (p: PuertaLateralInput) =>
  p.cierre ? CIERRES_PUERTA_LATERAL[p.cierre] : "Cierre pendiente";
