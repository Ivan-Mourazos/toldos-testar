import { normalizeFaldon, medidasTerminado, aumentoRemate, rayaRemate } from './faldonConfiguration.js';

// Lados del polígono terminado en orden antihorario desde abajo-izquierda: abajo, derecha, arriba, izquierda.
const LADOS = ['abajo', 'derecha', 'arriba', 'izquierda'];

/** Qué borde de la ficha es cada lado del dibujo. */
export function bordeDeLado(f, lado) {
  if (f.tipo === 'FRONTAL' || lado === 'abajo' || lado === 'arriba') return lado;
  const paredIzq = f.mano !== 'MFD';
  return (lado === 'izquierda') === paredIzq ? 'pared' : 'delante';
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const norm = (v) => { const n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n]; };
// Normal exterior de un lado recorrido en sentido antihorario.
const exterior = (a, b) => { const d = norm(sub(b, a)); return [d[1], -d[0]]; };
const desplazar = ([a, b], d) => { const n = exterior(a, b); return [[a[0] + n[0] * d, a[1] + n[1] * d], [b[0] + n[0] * d, b[1] + n[1] * d]]; };
function cruce([a, b], [c, d]) {
  const r = sub(b, a), s = sub(d, c), den = r[0] * s[1] - r[1] * s[0];
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  return [a[0] + t * r[0], a[1] + t * r[1]];
}

export function geometriaFaldon(raw, { esPvc }) {
  const f = normalizeFaldon(raw), m = medidasTerminado(f);
  const tope = Math.max(m.izq, m.der);
  // Lateral: abajo horizontal, arriba inclinado. Frontal: arriba horizontal (perfil de carga), abajo inclinado.
  const base = f.tipo === 'LATERAL'
    ? [[0, 0], [m.ancho, 0], [m.ancho, m.der], [0, m.izq]]
    : [[0, tope - m.izq], [m.ancho, tope - m.der], [m.ancho, tope], [0, tope]];
  const aumentos = Object.fromEntries(LADOS.map((l) => [l, aumentoRemate(f.remates[bordeDeLado(f, l)], esPvc)]));
  const lados = LADOS.map((l, i) => [base[i], base[(i + 1) % 4]]);
  const corteSinMover = LADOS.map((_, i) => cruce(desplazar(lados[(i + 3) % 4], aumentos[LADOS[(i + 3) % 4]]), desplazar(lados[i], aumentos[LADOS[i]])));
  const x0 = Math.min(...corteSinMover.map((p) => p[0])), y0 = Math.min(...corteSinMover.map((p) => p[1]));
  const mover = (p) => [p[0] - x0, p[1] - y0];
  const terminado = base.map(mover), corte = corteSinMover.map(mover);
  const rayas = [];
  LADOS.forEach((l, i) => {
    const borde = bordeDeLado(f, l);
    for (const desdeCorte of rayaRemate(f.remates[borde], esPvc)) {
      // Raya paralela al lado terminado, hacia dentro, a (desdeCorte − aumento) del terminado; de esquina a esquina del terminado.
      const [a, b] = desplazar([terminado[i], terminado[(i + 1) % 4]], -(desdeCorte - aumentos[l]));
      const previo = [terminado[(i + 3) % 4], terminado[i]], siguiente = [terminado[(i + 1) % 4], terminado[(i + 2) % 4]];
      const p1 = cruce([a, b], previo), p2 = cruce([a, b], siguiente);
      rayas.push({ borde: l, distancia: desdeCorte, x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] });
    }
  });
  let ventana = null, cristal = null;
  if (f.ventana) {
    const v = f.ventana, xa = terminado[0][0] + v.izquierda, xb = terminado[1][0] - v.derecha;
    const ya = Math.max(terminado[0][1], terminado[1][1]) + v.abajo, yb = ya + v.alto;
    ventana = [[xa, ya], [xb, ya], [xb, yb], [xa, yb]];
    cristal = { ancho: xb - xa + 4, alto: v.alto + 4 };
  }
  let puerta = null;
  if (f.puerta) {
    const xa = terminado[0][0] + f.puerta.desdeIzquierda, xb = xa + f.puerta.ancho, ya = Math.max(terminado[0][1], terminado[1][1]);
    puerta = [{ x1: xa, y1: ya, x2: xa, y2: ya + f.puerta.alto }, { x1: xb, y1: ya, x2: xb, y2: ya + f.puerta.alto }];
  }
  const xs = corte.map((p) => p[0]), ys = corte.map((p) => p[1]);
  return { terminado, corte, caja: { ancho: Math.max(...xs), alto: Math.max(...ys) }, rayas, ventana, cristal, puerta, aumentos };
}
