import { rayaAbajoDeResto } from '../domain/corteLona/rayaRestos.js';
import { BORDE_MINIMO_MM } from '../domain/corteLona/estirarAlBorde.js';
import type { CortePuertas, EntidadesPuertas, PiezaPuerta, Punto } from './tipos.ts';

// El corte del plano es el del DXF de corte (Iván, 24/10/2026, flujo del DWG): lo que se toque en ZWCAD es lo que se corta. Estas
// funciones pasan las entidades del corte (mm) al plano (cm): un corte entero en su rollo, o lo que cae dentro de una pieza
// para dibujarla suelta como muestra, con sus líneas recortadas a ella. El plano no reconstruye nada.

type Colocada = CortePuertas['colocadas'][number];
const vacias = (): EntidadesPuertas => ({ lineas: [], textos: [], arcos: [], circulos: [] });

/** Todo el corte en cm, con el principio del rollo en (0, `yc`). */
export function corteEnPlano(c: CortePuertas, yc: number): EntidadesPuertas {
  const e = c.entidades;
  return {
    lineas: e.lineas.map(a => ({ ...a, x1: a.x1 / 10, x2: a.x2 / 10, y1: yc + a.y1 / 10, y2: yc + a.y2 / 10 })),
    arcos: e.arcos.map(a => ({ ...a, x: a.x / 10, y: yc + a.y / 10, r: a.r / 10 })),
    circulos: e.circulos.map(a => ({ ...a, x: a.x / 10, y: yc + a.y / 10, r: a.r / 10 })),
    textos: e.textos.map(a => ({ ...a, x: a.x / 10, y: yc + a.y / 10, h: a.h / 10 })),
  };
}

/** La caja (cm, con el rollo en `yc`) de las piezas que se cortan de restos, para acotar su ancho y alto totales
 * (Iván, 23/11/2026, AR2605694). Nada si no hay. */
export function cajaRestos(c: CortePuertas, yc: number): { x0: number; y0: number; x1: number; y1: number } | null {
  const r = c.colocadas.filter(t => t.aparte);
  if (!r.length) return null;
  const w = (t: Colocada) => t.girada ? t.pieza.alto : t.pieza.ancho, h = (t: Colocada) => t.girada ? t.pieza.ancho : t.pieza.alto;
  return { x0: Math.min(...r.map(t => t.x / 10)), y0: yc + Math.min(...r.map(t => t.y / 10)),
    x1: Math.max(...r.map(t => t.x / 10 + w(t))), y1: yc + Math.max(...r.map(t => t.y / 10 + h(t))) };
}

/** Las dos cotas del bloque de restos: el ancho debajo, a `abajo` cm, y el alto a la derecha, a `derecha` cm. El texto del
 * alto va tumbado al lado de su línea: con 20 cm de letra no cabe girado entre las rayas de un bloque de 12 (AR2604906).
 * Devuelve también hasta dónde llega a la derecha. */
export function cotasRestos(caja: { x0: number; y0: number; x1: number; y1: number }, abajo: number, derecha: number, estilo = 'XERA 20') {
  const d = caja.x1 + derecha;
  return {
    hasta: d + 45,
    cotas: [
      { capa: 'cotas', estilo, x1: caja.x0, y1: caja.y0, x2: caja.x1, y2: caja.y0, d: caja.y0 - abajo, giro: 0, valor: caja.x1 - caja.x0 },
      { capa: 'cotas', estilo, x1: caja.x1, y1: caja.y0, x2: caja.x1, y2: caja.y1, d, giro: 90, valor: caja.y1 - caja.y0,
        textoHorizontal: true, posicionTexto: [d + 25, (caja.y0 + caja.y1) / 2] as Punto },
    ],
  };
}

/** Un segmento recortado a la caja (Liang–Barsky); nada si queda fuera o se reduce a un punto. */
export function recortar([x1, y1, x2, y2]: number[], caja: { x0: number; y0: number; x1: number; y1: number }, tol = 0.01) {
  const [dx, dy] = [x2 - x1, y2 - y1];
  let [t0, t1] = [0, 1];
  for (const [p, q] of [[-dx, x1 - caja.x0 + tol], [dx, caja.x1 + tol - x1], [-dy, y1 - caja.y0 + tol], [dy, caja.y1 + tol - y1]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  if ((t1 - t0) * Math.hypot(dx, dy) < tol) return null;
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}

/** Distancia del punto al segmento. */
function distancia([px, py]: number[], [ax, ay]: number[], [bx, by]: number[]) {
  const [dx, dy] = [bx - ax, by - ay], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Dentro del contorno o sobre él (con 0,5 mm de tolerancia). */
function enPieza(p: number[], contorno: number[][]) {
  if (contorno.some((a, i) => distancia(p, a, contorno[(i + 1) % contorno.length]) < .5)) return true;
  let dentro = false;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [contorno[i], contorno[j]];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/** Los tramos del segmento que caen en la pieza: se parte donde cruza su contorno y se queda lo de dentro o encima. */
function tramosEnPieza([x1, y1, x2, y2]: number[], contorno: number[][]): number[][] {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const cortes = [0, 1];
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length], [ex, ey] = [b[0] - a[0], b[1] - a[1]], d = dx * ey - dy * ex;
    if (Math.abs(d) < 1e-12) return;
    const t = ((a[0] - x1) * ey - (a[1] - y1) * ex) / d, u = ((a[0] - x1) * dy - (a[1] - y1) * dx) / d;
    if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) cortes.push(t);
  });
  // También en las esquinas por las que pasa rozando: una raya del DXF de corte a una milésima del borde no corta la cabeza.
  const l2 = dx * dx + dy * dy;
  for (const a of contorno) {
    const t = ((a[0] - x1) * dx + (a[1] - y1) * dy) / l2;
    if (t > 0 && t < 1 && distancia(a, [x1, y1], [x2, y2]) < .5) cortes.push(t);
  }
  cortes.sort((a, b) => a - b);
  const tramos: number[][] = [];
  for (let k = 1; k < cortes.length; k++) {
    const [t0, t1] = [cortes[k - 1], cortes[k]];
    if ((t1 - t0) * Math.hypot(dx, dy) < .1 || !enPieza([x1 + (t0 + t1) / 2 * dx, y1 + (t0 + t1) / 2 * dy], contorno)) continue;
    const ultimo = tramos.at(-1);
    if (ultimo && Math.abs(ultimo[2] - (x1 + t0 * dx)) < 1e-9 && Math.abs(ultimo[3] - (y1 + t0 * dy)) < 1e-9) [ultimo[2], ultimo[3]] = [x1 + t1 * dx, y1 + t1 * dy];
    else tramos.push([x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy]);
  }
  return tramos;
}

const CAPAS_CORTE = ['DISCO1', 'DISCO2', 'CUTTER'];
const capaDeCorte = (lineas: EntidadesPuertas['lineas']) => lineas.find(l => CAPAS_CORTE.includes(l.capa))?.capa ?? 'DISCO1';

/** El contorno de la pieza en el rollo (mm), como la coloca el corte. */
const contornoEnRollo = (t: Colocada) => t.pieza.contorno.map(([a, b]) => t.girada
  ? [t.x + (t.pieza.alto - b) * 10, t.y + a * 10] : [t.x + a * 10, t.y + b * 10]);

/** Sacos y cristales se pueden cortar de un resto; la lona de la puerta, no. */
const deResto = (t: Colocada) => t.pieza.clase === 'saco' || t.pieza.clase === 'cristal';

/** En los cortes que son solo de sacos o de cristales, la raya del orillo de cada pieza, suelta por los dos lados
 * (rayaRestos.js). Se pone después de estirar al borde: la pieza que estaba a menos de 1 cm ya llega hasta él.
 * `esDeResto`: para los cortes que son un saco aunque su pieza sea un paño (el saco confeccionado). */
export function rayasSueltasEnOrillo(c: CortePuertas, esDeResto = c.colocadas.every(deResto)) {
  if (!c.colocadas.length || !esDeResto) return;
  const cortes = c.entidades.lineas.filter(l => CAPAS_CORTE.includes(l.capa) && Math.abs(l.y1 - l.y2) < .01);
  for (const t of c.colocadas) if (!t.aparte) for (const [x0, y, x1] of tramosEnOrillo(c, t, contornoEnRollo(t), BORDE_MINIMO_MM - .01)) {
    // Con esquinas en curva la pieza no se estira y conserva su raya, que no va por el orillo.
    if (cortes.some(l => Math.abs(l.y1 - y) < .01 && Math.min(l.x1, l.x2) < x1 - .01 && Math.max(l.x1, l.x2) > x0 + .01)) continue;
    const raya = rayaAbajoDeResto(x0, x1, y < c.anchoRollo / 2 ? 0 : c.anchoRollo, capaDeCorte(c.entidades.lineas));
    if (raya) c.entidades.lineas.push(raya);
  }
}

/** Los lados rectos del contorno que caen en el orillo del rollo, sin las esquinas redondeadas, en mm del rollo. */
function tramosEnOrillo(c: CortePuertas, t: Colocada, contorno: number[][], tolerancia = .01): number[][] {
  const r = (t.pieza.radio ?? 0) * 10, tramos: number[][] = [];
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length];
    const borde = [0, c.anchoRollo].find(y => Math.abs(a[1] - y) < tolerancia && Math.abs(b[1] - y) < tolerancia && Math.abs(a[1] - b[1]) < .01);
    if (borde === undefined) return;
    const [x0, x1] = [Math.min(a[0], b[0]) + r, Math.max(a[0], b[0]) - r];
    if (x1 - x0 > .01) tramos.push([x0, a[1], x1, a[1]]);
  });
  return tramos;
}

/** La raya de abajo de una muestra (cm), separada de los lados como en rayaRestos.js. Con el lado de abajo inclinado, se queda. */
function soltarRayaDeAbajo(salida: EntidadesPuertas, p: PiezaPuerta) {
  const fondo = Math.min(...p.contorno.map(q => q[1])), r = p.radio ?? 0, CERCA = .05;
  p.contorno.forEach((a, i) => {
    const b = p.contorno[(i + 1) % p.contorno.length];
    if (Math.abs(a[1] - b[1]) > .001 || a[1] - fondo > CERCA) return;
    const [x0, x1] = [Math.min(a[0], b[0]) + r, Math.max(a[0], b[0]) - r];
    const suyas = salida.lineas.filter(l => CAPAS_CORTE.includes(l.capa) && Math.abs(l.y1 - a[1]) < CERCA && Math.abs(l.y2 - a[1]) < CERCA
      && Math.min(l.x1, l.x2) > x0 - CERCA && Math.max(l.x1, l.x2) < x1 + CERCA);
    const raya = suyas.length ? rayaAbajoDeResto(x0 * 10, x1 * 10, suyas[0].y1 * 10, suyas[0].capa) : null;
    if (!raya) return;
    salida.lineas = salida.lineas.filter(l => !suyas.includes(l));
    salida.lineas.push({ capa: raya.capa, x1: raya.x1 / 10, y1: suyas[0].y1, x2: raya.x2 / 10, y2: suyas[0].y1 });
  });
}

/** Los textos del DXF de corte que no son de ninguna pieza (el título «MATERIAL · CORTE», REVÉS…), en el orden del DXF de corte. */
export function textosFuera(c: CortePuertas): EntidadesPuertas['textos'] {
  return c.entidades.textos.filter(a => !c.colocadas.some(t => {
    const [w, h] = t.girada ? [t.pieza.alto, t.pieza.ancho] : [t.pieza.ancho, t.pieza.alto];
    return a.x >= t.x - .01 && a.x <= t.x + w * 10 + .01 && a.y >= t.y - .01 && a.y <= t.y + h * 10 + .01;
  }));
}

/**
 * Lo del DXF de corte dentro de una pieza colocada, en cm y en el sistema de la pieza: sin girar, con su esquina de abajo a la
 * izquierda en el origen. Las líneas que la cruzan (cortes compartidos con sus vecinas) se recortan a su caja.
 * `cerrarOrillo`: para las muestras del plano, que no van contra el borde del rollo. El lado que en el rollo apoyaba en
 * el orillo no lleva raya en el DXF de corte (Iván, 16/12/2026), pero suelta la pieza tiene que salir cerrada. En sacos y
 * cristales, esa raya va separada de los lados, para poder borrarla en la máquina (Iván, 29/12/2026). También la de abajo
 * de cada muestra, tocara o no el orillo en la fila del rollo: en el plano va sola, apoyada en el borde de su resto.
 * `union`: los lados por los que la muestra va pegada a la otra mitad del saco; esa raya es de las dos y va entera.
 */
export function entidadesDePieza(c: CortePuertas, t: Colocada, { cerrarOrillo = false, union = {} }:
  { cerrarOrillo?: boolean; union?: { arriba?: boolean; abajo?: boolean } } = {}): EntidadesPuertas {
  const p = t.pieza, [w, h] = t.girada ? [p.alto, p.ancho] : [p.ancho, p.alto];
  const caja = { x0: t.x, y0: t.y, x1: t.x + w * 10, y1: t.y + h * 10 };
  const dentro = (x: number, y: number) => x >= caja.x0 - .01 && x <= caja.x1 + .01 && y >= caja.y0 - .01 && y <= caja.y1 + .01;
  // Del rollo (mm) a la pieza (cm): girada, lo de arriba de la pieza queda a la izquierda, como al colocarla.
  const local = (x: number, y: number): [number, number] => {
    const u = (x - t.x) / 10, v = (y - t.y) / 10;
    return t.girada ? [v, p.alto - u] : [u, v];
  };
  const giro = t.girada ? -90 : 0;
  const salida = vacias();
  // El contorno de la pieza en el rollo (mm), como lo coloca el corte: de su caja solo vale lo que cae en ella. Con las
  // cabezas del saco inclinado o una pestaña, la caja coge trozos de las rayas de la vecina (Iván, 26/10/2026, AR2605035).
  const contorno = contornoEnRollo(t);
  for (const a of c.entidades.lineas) {
    const r = recortar([a.x1, a.y1, a.x2, a.y2], caja);
    if (!r) continue;
    for (const s of tramosEnPieza(r, contorno)) {
      const [p1, p2] = [local(s[0], s[1]), local(s[2], s[3])];
      salida.lineas.push({ ...a, x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] });
    }
  }
  if (cerrarOrillo) for (const tramo of tramosEnOrillo(c, t, contorno)) {
    // Girada en el rollo, en la muestra ese lado es uno de los verticales y va entero.
    const entera = t.girada || (tramo[1] < c.anchoRollo / 2 ? union.abajo : union.arriba);
    if (deResto(t) && !entera) {
      if (c.entidades.lineas.some(l => CAPAS_CORTE.includes(l.capa) && Math.abs(l.y1 - tramo[1]) < .01 && Math.abs(l.y2 - tramo[1]) < .01
        && Math.min(l.x1, l.x2) >= tramo[0] - .01 && Math.max(l.x1, l.x2) <= tramo[2] + .01)) continue;
      const raya = rayaAbajoDeResto(tramo[0], tramo[2], tramo[1]);
      if (!raya) continue;
      tramo.splice(0, 4, raya.x1, raya.y1, raya.x2, raya.y2);
    }
    const [p1, p2] = [local(tramo[0], tramo[1]), local(tramo[2], tramo[3])];
    // En un corte solo de sacos el DXF de corte ya trae la suelta (rayasSueltasEnOrillo): la entera la sustituye, no se le suma.
    const enElTramo = (x: number, y: number) => x > Math.min(p1[0], p2[0]) - .01 && x < Math.max(p1[0], p2[0]) + .01
      && y > Math.min(p1[1], p2[1]) - .01 && y < Math.max(p1[1], p2[1]) + .01;
    salida.lineas = salida.lineas.filter(l => !(CAPAS_CORTE.includes(l.capa) && enElTramo(l.x1, l.y1) && enElTramo(l.x2, l.y2)));
    salida.lineas.push({ capa: capaDeCorte(salida.lineas), x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] });
  }
  if (cerrarOrillo && deResto(t) && !union.abajo) soltarRayaDeAbajo(salida, p);
  for (const a of c.entidades.arcos) {
    if (!dentro(a.x, a.y)) continue;
    const [x, y] = local(a.x, a.y);
    salida.arcos.push({ ...a, x, y, r: a.r / 10, desde: a.desde + giro, hasta: a.hasta + giro });
  }
  for (const a of c.entidades.circulos) {
    if (!dentro(a.x, a.y)) continue;
    const [x, y] = local(a.x, a.y);
    salida.circulos.push({ ...a, x, y, r: a.r / 10 });
  }
  for (const a of c.entidades.textos) {
    if (!dentro(a.x, a.y)) continue;
    const [x, y] = local(a.x, a.y);
    salida.textos.push({ ...a, x, y, h: a.h / 10, giro: (a.giro ?? 0) + giro });
  }
  return salida;
}
