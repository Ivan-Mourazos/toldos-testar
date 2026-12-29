// Una raya copiada dos veces en ZWCAD se cortaría dos veces (Iván, 28/12/2026). Se quitan las copias y se juntan las rectas de
// la misma capa que se pisan; las que solo se tocan por la punta se quedan como están. Medidas en mm.
const MISMA_RECTA = 0.02, PISA = 0.05;

/** La recta que cubre las dos, si van por el mismo sitio y se pisan; null si no. */
function juntar(p, q) {
  const [larga, corta] = Math.hypot(p.x2 - p.x1, p.y2 - p.y1) >= Math.hypot(q.x2 - q.x1, q.y2 - q.y1) ? [p, q] : [q, p];
  const largo = Math.hypot(larga.x2 - larga.x1, larga.y2 - larga.y1);
  if (!largo) return corta.x1 === larga.x1 && corta.y1 === larga.y1 ? larga : null;
  const [ux, uy] = [(larga.x2 - larga.x1) / largo, (larga.y2 - larga.y1) / largo];
  const puntos = [[corta.x1, corta.y1], [corta.x2, corta.y2]].map(([x, y]) => ({ x, y, t: (x - larga.x1) * ux + (y - larga.y1) * uy, d: (y - larga.y1) * ux - (x - larga.x1) * uy }));
  if (puntos.some((a) => Math.abs(a.d) > MISMA_RECTA)) return null;
  const [a, b] = puntos.sort((m, n) => m.t - n.t), pisado = Math.min(b.t, largo) - Math.max(a.t, 0);
  if (pisado <= Math.min(PISA, (b.t - a.t) / 2)) return null;
  return { ...larga, ...(a.t < 0 ? { x1: a.x, y1: a.y } : {}), ...(b.t > largo ? { x2: b.x, y2: b.y } : {}) };
}

export function sinRectasRepetidas(lineas) {
  const salida = [];
  for (const linea of lineas) {
    let actual = linea, sitio = salida.length;
    // Al alargarse puede llegar a pisar otra que ya estaba: se repite hasta que no toca ninguna.
    for (let i = 0; i < salida.length; i++) {
      const otra = salida[i], junta = otra && otra.capa === actual.capa ? juntar(otra, actual) : null;
      if (!junta) continue;
      if (sitio < salida.length) salida[sitio] = null;
      [actual, sitio] = [junta, Math.min(i, sitio)];
      salida[i] = null;
      i = -1;
    }
    salida[sitio] = actual;
  }
  return salida.filter(Boolean);
}

/** Arcos o círculos sin las copias exactas (a menos de una centésima). */
export function sinCurvasRepetidas(curvas) {
  const vistas = new Set(), r = (v) => Math.round(v * 100), vuelta = (g) => r(((g % 360) + 360) % 360) % 36000;
  return curvas.filter((c) => {
    const clave = [c.capa, r(c.x), r(c.y), r(c.r), ...(c.desde === undefined ? [] : [vuelta(c.desde), vuelta(c.hasta)])].join('|');
    return !vistas.has(clave) && vistas.add(clave);
  });
}
