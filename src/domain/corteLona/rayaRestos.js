// Iván, 17/12/2026: en las piezas que se cortan de restos, la raya de abajo (el borde del resto) sí va, pero separada
// medio centímetro de cada lado. El programa de la máquina, al quitar una raya, se lleva las que se tocan con ella;
// suelta, el operario puede borrarla sin tocar las demás o dejarla y terminar ese medio centímetro a mano.
// Iván, 29/12/2026: igual en todo lo que puede salir de un resto: los cortes de sacos y de cristales y los cachos
// apartados. La lona de la puerta o del toldo, que sale del rollo, sigue sin raya en el orillo.
export const SEPARACION_RAYA_RESTOS_MM = 5;

/** La raya de abajo de una pieza de restos que va de `x0` a `x1`, separada de sus lados; null si no queda raya. */
export function rayaAbajoDeResto(x0, x1, y, capa = 'DISCO1') {
  const a = Math.min(x0, x1) + SEPARACION_RAYA_RESTOS_MM, b = Math.max(x0, x1) - SEPARACION_RAYA_RESTOS_MM;
  return b - a > 0.01 ? { capa, x1: a, y1: y, x2: b, y2: y } : null;
}
