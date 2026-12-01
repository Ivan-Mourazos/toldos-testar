// Los ML del corte en la hoja de taller (Iván, 16/11/2026: «que se anoten los ML del corte en el pdf,
// debajo del material»). Salen del mismo corte de lona que la pantalla (src/remolques/corte): lo que
// comparte lona se corta junto, así que la hoja de cada elemento dice los ML del corte entero de su lona.
// Una sola línea, para no quitar sitio a las observaciones.

/** Lo que hace falta de la vista del corte (corte/archivos.js → vista). */
export interface VistaCorteMetros {
  cortes: Array<{ largo: number; opcion?: string; versiones?: string[]; apartes?: Array<{ w: number }> }>;
  aMano: Array<{ versiones?: string[] }>;
}

const ml = (mm: number) => `${(mm / 1000).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ML`;

/** «OPCIÓN 1 · TIRA EMPATADA EN DOS · ELEGIR SOLO UNA» → «OPCIÓN 1». */
// Lo que va aparte «para cortar de restos» (la tira entera, la tapa que no cabe) no entra en el largo del corte,
// pero también gasta lona: se suma detrás, «5,95 ML + 3,99 ML» (Iván, 01/12/2026, AR2605809), sin más texto.
const conRestos = (corte: VistaCorteMetros["cortes"][number]) =>
  [ml(corte.largo), ...(corte.apartes ?? []).map((a) => ml(a.w))].join(" + ");

const nombreOpcion = (opcion: string) => /^OPCIÓN \d+/.exec(opcion)?.[0] ?? opcion;

/**
 * Por versión de elemento, la línea que va debajo del MATERIAL: «CORTE: 12,35 ML»; con dos opciones,
 * las dos; si se corta a mano, lo dice. Nada más de texto (Iván, 01/12/2026: «solo XX ML + XX ML»).
 */
export function metrosCortePorElemento(vista: VistaCorteMetros | null | undefined): Record<string, string> {
  const partes: Record<string, string[]> = {};
  if (!vista) return {};
  for (const corte of vista.cortes) {
    for (const version of corte.versiones ?? []) {
      (partes[version] ??= []).push(corte.opcion ? `${nombreOpcion(corte.opcion)} ${conRestos(corte)}` : conRestos(corte));
    }
  }
  const lineas: Record<string, string> = {};
  for (const [version, textos] of Object.entries(partes)) lineas[version] = `CORTE: ${textos.join(" / ")}`;
  for (const a of vista.aMano) for (const version of a.versiones ?? []) lineas[version] = "CORTE: A MANO";
  return lineas;
}
