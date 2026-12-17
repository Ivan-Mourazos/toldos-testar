import type { Goma } from "../calc/goma.ts";

// Qué goma perimetral trae el pedido de RPS (diseño del 17/12/2026). Solo qué goma es, nunca los
// metros: las cantidades de RPS suelen ser rollos sueltos o reposiciones. Orden: el texto de la línea
// del elemento y, si no dice nada, una única goma entre las líneas del pedido.

const sinAcentos = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

// «GOMA NEGRA DE 6 MM», «GOMA ELASTICA NEGRA DE 6MM», «GOMA ELASTICA :BLANCO :6MM».
const GOMA_EN_TEXTO = /GOMA(?:\s+ELASTICA)?[\s:]+([A-Z]+)[\s:]+(?:DE\s+)?(\d+)\s*MM/g;
const COLORES: Record<string, string> = { BLANCA: "BLANCO", NEGRA: "NEGRO", AMARILLA: "AMARILLO", CAQUI: "KAKI" };

/** El código de la goma que dice el texto, si dice color y grosor y está en la lista; si no, null. */
export function gomaEnTexto(texto: string, gomas: readonly Goma[]): string | null {
  const encontradas = new Set<string>();
  for (const [, color, grosor] of sinAcentos(texto).matchAll(GOMA_EN_TEXTO)) {
    const goma = gomas.find((g) => g.color === (COLORES[color] ?? color) && g.grosor === Number(grosor));
    if (goma) encontradas.add(goma.codigo);
  }
  return encontradas.size === 1 ? [...encontradas][0] : null;
}

/** La goma de las líneas del pedido, si entre ellas hay exactamente una de la lista; si no, null. */
export function gomaDeLineasPedido(codigosArticulo: readonly string[], gomas: readonly Goma[]): string | null {
  const encontradas = new Set(codigosArticulo.map((c) => c.trim()).filter((c) => gomas.some((g) => g.codigo === c)));
  return encontradas.size === 1 ? [...encontradas][0] : null;
}

/** La goma que se propone para un elemento importado de RPS; "" si el pedido no dice nada. */
export function gomaPropuestaRps(
  pedido: { gomasPedido?: readonly string[] },
  linea: { descripcion: string; detalle: string },
  gomas: readonly Goma[],
): string {
  return gomaEnTexto(`${linea.descripcion} ${linea.detalle}`, gomas)
    ?? gomaDeLineasPedido(pedido.gomasPedido ?? [], gomas)
    ?? "";
}
