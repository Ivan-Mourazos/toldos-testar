// La misma regla para toldos, remolques, puertas y piscinas: el disco no pasa dos veces por la misma recta. Cada producto
// tenía la suya y agrupaba las rectas por su medida redondeada, así que dos rayas a una milésima podían caer a los dos lados
// del redondeo y cortarse las dos (AR2605035: 4,24 m en el saco en dos; Iván, 28/12/2026).

/**
 * Une los tramos que se tocan o se pisan sobre la misma recta. Conserva el orden de llegada de las rectas y la medida de la
 * primera de cada grupo.
 * @template {string | number} T
 * @param {Array<[T, number, number, number]>} tramos [eje, posición de la recta, desde, hasta]
 * @param {{ separacion?: number, hueco?: number }} [tolerancias] en mm: lo que pueden distar dos rayas para ser la misma recta y el
 * hueco entre dos tramos que se dan por seguidos
 * @returns {Array<[T, number, number, number]>}
 */
export function unirRectas(tramos, { separacion = 0.02, hueco = 0.001 } = {}) {
  const rectas = [], porZona = new Map();
  const zona = (c) => Math.floor(c / separacion);
  for (const [eje, c, a, b] of tramos) {
    // Una recta a menos de `separacion` está en su zona o en una de las dos de al lado.
    const cerca = [-1, 0, 1].flatMap((d) => porZona.get(`${eje}|${zona(c) + d}`) ?? []).filter((r) => Math.abs(r.c - c) <= separacion);
    let recta = cerca.sort((p, q) => Math.abs(p.c - c) - Math.abs(q.c - c))[0];
    if (!recta) {
      recta = { eje, c, tramos: [] };
      rectas.push(recta);
      const clave = `${eje}|${zona(c)}`;
      porZona.set(clave, [...porZona.get(clave) ?? [], recta]);
    }
    recta.tramos.push([Math.min(a, b), Math.max(a, b)]);
  }
  return rectas.flatMap(({ eje, c, tramos: suyos }) => {
    const unidos = [];
    for (const [a, b] of suyos.sort((p, q) => p[0] - q[0])) {
      const u = unidos.at(-1);
      if (u && a <= u[1] + hueco) u[1] = Math.max(u[1], b);
      else unidos.push([a, b]);
    }
    return unidos.map(([a, b]) => [eje, c, a, b]);
  });
}
