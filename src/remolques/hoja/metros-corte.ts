// Los ML del corte en la hoja de taller (Iván, 16/11/2026: «que se anoten los ML del corte en el pdf,
// debajo del material»). Salen del mismo corte de lona que la pantalla (src/remolques/corte): lo que
// comparte lona se corta junto, así que la hoja de cada elemento dice los ML del corte entero de su lona.
// Una sola línea, para no quitar sitio a las observaciones.

/** Lo que hace falta de la vista del corte (corte/archivos.js → vista). */
export interface VistaCorteMetros {
  cortes: Array<{ largo: number; opcion?: string; versiones?: string[]; apartes?: Array<{ w: number }> }>;
  aMano: Array<{ versiones?: string[] }>;
}

// En centímetros enteros, para que el total sea la suma exacta de lo que se lee.
const cm = (mm: number) => Math.round(mm / 10);
const ml = (cms: number) => `${(cms / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ML`;

// Lo que va aparte «para cortar de restos» (la tira entera, la tapa que no cabe) no entra en el largo del corte,
// pero también gasta lona. Primero el total y, si hay restos, el desglose: «9,94 ML (5,95 ML + 3,99 ML RESTOS)»
// (Iván, 01/12/2026, AR2605809/AR2605823). Sin restos, solo «5,95 ML».
const conRestos = (corte: VistaCorteMetros["cortes"][number]) => {
  const largo = cm(corte.largo);
  const restos = (corte.apartes ?? []).reduce((suma, a) => suma + cm(a.w), 0);
  return restos ? `${ml(largo + restos)} (${ml(largo)} + ${ml(restos)} RESTOS)` : ml(largo);
};

/**
 * Por versión de elemento, la línea que va debajo del MATERIAL: «CORTE: 12,35 ML»; con dos opciones,
 * las dos en la misma fila, sin nombrarlas; si se corta a mano, lo dice. Nada más de texto (Iván, 01/12/2026).
 */
export function metrosCortePorElemento(vista: VistaCorteMetros | null | undefined): Record<string, string> {
  const partes: Record<string, string[]> = {};
  if (!vista) return {};
  for (const corte of vista.cortes) {
    for (const version of corte.versiones ?? []) {
      (partes[version] ??= []).push(conRestos(corte));
    }
  }
  const lineas: Record<string, string> = {};
  for (const [version, textos] of Object.entries(partes)) lineas[version] = `CORTE: ${textos.join(" / ")}`;
  for (const a of vista.aMano) for (const version of a.versiones ?? []) lineas[version] = "CORTE: A MANO";
  return lineas;
}
