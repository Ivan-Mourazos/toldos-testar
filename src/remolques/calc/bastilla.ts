import type { LonaInput } from "./lona.ts";

// Bastilla de abajo de la lona alta (AR2606053): la normal dobla 3 cm; la doble, dos vueltas de 4,5.
export const VUELTA_DOBLE = 4.5;
export const BASE_NORMAL = 3.5;
/** Letras del acabado del ollao: cabe «NÍQUEL PULIDO». */
export const MAX_ACABADO = 16;

// En cm desde el corte. El AR2606053 marca los ollaos 1 cm dentro del terminado.
export function bajo(i: LonaInput) {
  const doble = i.bastillaAbajo === "doble";
  const base = doble ? 2 * VUELTA_DOBLE : BASE_NORMAL;
  const grande = i.ollao === "grande" && i.modoOllaos !== "SIN OLLAOS";
  const acabado = grande && typeof i.ollaoAcabado === "string"
    ? i.ollaoAcabado.trim().replace(/\s+/g, " ").toUpperCase().slice(0, MAX_ACABADO).trim() : "";
  const n14 = grande ? ["N14", acabado].filter(Boolean).join(" ") : "";
  const bastilla = doble ? "B.D. (4,5)" : "B.N. (3)";
  const rotulo = i.modoOllaos === "SIN OLLAOS" ? bastilla : [bastilla, "+ OLLAOS", n14].filter(Boolean).join(" ");
  return { doble, base, extra: base - BASE_NORMAL, marca: base + 1, n14, rotulo };
}
