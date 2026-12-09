export const EMPATE_CRISTAL_CM = 2;

/** Anchos de corte para empatar en vertical, con un solape de 2 cm por unión. */
export function anchosCristal(ancho, alto, rollo) {
  if (Math.min(ancho, alto) <= rollo) return [ancho];
  const avance = rollo - EMPATE_CRISTAL_CM;
  const tramos = Math.ceil((ancho - EMPATE_CRISTAL_CM) / avance);
  return Array.from({ length: tramos }, (_, i) => Math.min(rollo, ancho - i * avance));
}
