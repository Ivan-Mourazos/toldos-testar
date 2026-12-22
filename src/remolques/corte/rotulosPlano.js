// Dónde va la letra de cada pieza (A1, A2 · B2…) en el dibujo de confección de los remolques: en el sitio libre más
// cercano al suyo, sin pisar cotas, notas ni rayas. Todo en cm, como el lienzo de plano.js.
import { geometriaCota } from '../../domain/corteLona/presentacion.js';
import { anchoArial } from '../../domain/corteLona/texto.js';

const MARGEN = 1.5;
const ALTURAS = [14, 12, 10, 8];
// Bajar un paso de letra (2 cm) cuesta como apartarla 10 cm.
const COSTE_LETRA = 5, PASO = 2, ALCANCE = 60;
const NO_SE_IMPRIME = 'vent-pre-noimpr';

const caja = (valor, x, y, h, giro = 0) => {
  const renglones = String(valor).split('\n');
  const w = Math.max(...renglones.map((r) => anchoArial(r, h))), alto = h * (1 + 1.66 * (renglones.length - 1));
  const [a, b] = Math.abs(giro % 180) === 90 ? [alto, w] : [w, alto];
  return { x0: x - a / 2, x1: x + a / 2, y0: y - b / 2, y1: y + b / 2 };
};

const tramosArco = (a) => {
  const barrido = (((a.hasta - a.desde) % 360) + 360) % 360 || 360, n = Math.max(4, Math.ceil(barrido / 10));
  const p = (k) => { const g = ((a.desde + barrido * k / n) * Math.PI) / 180; return [a.x + a.r * Math.cos(g), a.y + a.r * Math.sin(g)]; };
  return Array.from({ length: n }, (_, k) => [p(k), p(k + 1)]);
};

/** Rayas (con su capa) y cajas de texto de lo dibujado, menos el propio texto. */
function obstaculos(G, propio) {
  const rayas = [], cajas = [];
  const raya = (capa, a, b) => { if (capa !== NO_SE_IMPRIME) rayas.push({ capa, a, b }); };
  for (const l of G.lineas) raya(l.capa, [l.x1, l.y1], [l.x2, l.y2]);
  for (const p of G.polilineas) p.puntos.forEach((q, k) => { if (k) raya(p.capa, p.puntos[k - 1], q); else if (p.cerrada) raya(p.capa, p.puntos.at(-1), q); });
  for (const a of G.arcos) for (const [p, q] of tramosArco(a)) raya(a.capa, p, q);
  for (const c of G.circulos) cajas.push({ x0: c.x - c.r, x1: c.x + c.r, y0: c.y - c.r, y1: c.y + c.r });
  for (const t of G.textos) {
    if (t === propio) continue;
    const c = caja(t.valor, t.x, t.y, t.h, t.giro);
    // Los anclados por su punta (notas de la puerta lateral), desde ella.
    if (!t.centrado) { const [dx, dy] = t.giro === 90 ? [0, (c.y1 - c.y0) / 2] : [(c.x1 - c.x0) / 2, 0]; Object.assign(c, { x0: c.x0 + dx, x1: c.x1 + dx, y0: c.y0 + dy, y1: c.y1 + dy }); }
    cajas.push(c);
  }
  const m = (v) => v / 100, cm = ([x, y]) => [x * 100, y * 100];
  for (const q of G.cotas) {
    if (q.capa === NO_SE_IMPRIME) continue;
    const g = geometriaCota({ ...q, x1: m(q.x1), y1: m(q.y1), x2: m(q.x2), y2: m(q.y2), d: m(q.d),
      ...(q.fija ? { fija: m(q.fija) } : {}), ...(q.posicionTexto ? { posicionTexto: q.posicionTexto.map(m) } : {}) });
    for (const [a, b] of [...g.referencias, ...g.bases]) raya(q.capa, cm(a), cm(b));
    cajas.push(caja(g.texto, g.tx * 100, g.ty * 100, g.e.texto * 100, g.giro));
  }
  return { rayas, cajas };
}

// Si el segmento toca el rectángulo (recorte de Liang-Barsky).
function toca({ a, b }, r) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

// Dentro de la pieza: una raya hacia la derecha cruza su contorno de corte un número impar de veces.
const dentro = (x, y, corte) => corte.filter(({ a, b }) => (a[1] > y) !== (b[1] > y) && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])).length % 2 === 1;

/** { x, y, h } para la letra: su sitio de siempre si está libre; si no hay ninguno libre, también el de siempre. */
export function colocarLetra(G, texto) {
  const { rayas, cajas } = obstaculos(G, texto), corte = rayas.filter((r) => r.capa === 'DISCO1');
  const candidatos = [];
  for (const h of ALTURAS) for (let dx = -ALCANCE; dx <= ALCANCE; dx += PASO) for (let dy = -ALCANCE; dy <= ALCANCE; dy += PASO) {
    const lejos = Math.hypot(dx, dy);
    if (lejos <= ALCANCE) candidatos.push({ x: texto.x + dx, y: texto.y + dy, h, coste: lejos + (ALTURAS[0] - h) * COSTE_LETRA });
  }
  candidatos.sort((a, b) => a.coste - b.coste);
  const sitio = candidatos.find(({ x, y, h }) => {
    const c = caja(texto.valor, x, y, h), r = { x0: c.x0 - MARGEN, x1: c.x1 + MARGEN, y0: c.y0 - MARGEN, y1: c.y1 + MARGEN };
    return dentro(x, y, corte) && !cajas.some((k) => k.x0 < r.x1 && k.x1 > r.x0 && k.y0 < r.y1 && k.y1 > r.y0) && !rayas.some((s) => toca(s, r));
  });
  return sitio ? { x: sitio.x, y: sitio.y, h: sitio.h } : { x: texto.x, y: texto.y, h: texto.h };
}
