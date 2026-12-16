// Iván, 02/12/2026 (AR2605639: los sacos de stock llegaban a 299,25 de un rollo de 300): la máquina corta mal a menos
// de 1 cm del borde del rollo. La pieza que queda a menos de 1 cm de un borde se estira hasta él y, si ese borde no se
// corta (no lleva raya), la raya que queda encima se quita, como la de abajo.
// Solo rayas rectas (horizontales y verticales): las curvas que tocan el orillo (ganado, embudos) van hechas de
// tramos inclinados y no se aplastan contra el borde.
export const BORDE_MINIMO_MM = 10;
const CAPAS_CORTE = new Set(['DISCO1', 'DISCO2', 'CUTTER']);
const EPS = 0.001;
const JUNTO = 0.5;

/**
 * Corrige en su sitio las rayas de corte (mm, rollo de y = 0 a y = anchoRollo) que acaban a menos de
 * `minimo` de un borde. Devuelve cuántas rayas ha movido.
 */
export function estirarAlBorde(entidades, anchoRollo, { minimo = BORDE_MINIMO_MM, capas = CAPAS_CORTE } = {}) {
  if (!(anchoRollo > minimo) || !entidades?.lineas?.length) return 0;
  const bordes = [0, anchoRollo];
  const deCorte = (l) => capas.has(l.capa);
  const horizontal = (l) => Math.abs(l.y1 - l.y2) < EPS;
  const vertical = (l) => Math.abs(l.x1 - l.x2) < EPS;
  // Un borde que ya lleva raya la conserva. Desde el 16/12/2026 ningún corte deja raya en el orillo (Iván).
  const cortados = bordes.filter((b) => entidades.lineas.some((l) => deCorte(l) && horizontal(l) && Math.abs(l.y1 - b) < EPS));
  const borde = (y) => bordes.find((b) => Math.abs(y - b) > EPS && Math.abs(y - b) < minimo - EPS);
  // Puntos donde empieza una curva o una raya inclinada: ahí no se mueve nada, o la pieza quedaría abierta.
  const fijos = [
    ...entidades.lineas.filter((l) => deCorte(l) && !horizontal(l) && !vertical(l)).flatMap((l) => [[l.x1, l.y1], [l.x2, l.y2]]),
    ...(entidades.arcos ?? []).filter(deCorte).flatMap((a) => [a.desde, a.hasta].filter(Number.isFinite)
      .map((g) => [a.x + a.r * Math.cos(g * Math.PI / 180), a.y + a.r * Math.sin(g * Math.PI / 180)])),
  ];
  const fijo = (x, y) => fijos.some(([fx, fy]) => Math.abs(fx - x) < JUNTO && Math.abs(fy - y) < JUNTO);
  let movidas = 0;
  const lineas = [];
  for (const l of entidades.lineas) {
    let nueva = l;
    if (deCorte(l) && horizontal(l)) {
      const b = borde(l.y1);
      if (b !== undefined && !fijo(l.x1, l.y1) && !fijo(l.x2, l.y2)) nueva = { ...l, y1: b, y2: b };
    } else if (deCorte(l) && vertical(l)) {
      const b1 = fijo(l.x1, l.y1) ? undefined : borde(l.y1), b2 = fijo(l.x2, l.y2) ? undefined : borde(l.y2);
      if (b1 !== undefined || b2 !== undefined) nueva = { ...l, y1: b1 ?? l.y1, y2: b2 ?? l.y2 };
    }
    if (nueva === l) { lineas.push(l); continue; }
    movidas++;
    if (Math.abs(nueva.y1 - nueva.y2) < EPS && Math.abs(nueva.x1 - nueva.x2) < EPS) continue;
    if (horizontal(nueva) && bordes.some((b) => Math.abs(nueva.y1 - b) < EPS) && !cortados.some((b) => Math.abs(nueva.y1 - b) < EPS)) continue;
    lineas.push(nueva);
  }
  entidades.lineas = lineas;
  return movidas;
}
