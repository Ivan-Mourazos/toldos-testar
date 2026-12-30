// Ancho del rollo de la lona elegida, en mm. Lo dice el nombre del material: «PVC 580 ROJO 3020 · 300 AN»,
// «LONA G650 2L 650 :ROJO P12030 :270AN» o «:300 CM». Sin ancho en el nombre, el de siempre: 250.
export const ROLLO_NORMAL_MM = 2500;

export function rolloMm(material: string | null | undefined): number {
  const ancho = Number(/(?:^|[\s:·])(\d{3})\s*(?:AN|CM)\b/i.exec(String(material ?? ''))?.[1]);
  return ancho >= 100 && ancho <= 330 ? ancho * 10 : ROLLO_NORMAL_MM;
}
