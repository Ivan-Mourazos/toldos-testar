import { geometriaCota } from '../domain/corteLona/presentacion.js';
import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import type { LienzoEnrollable } from '../puertas/planoEnrollable.ts';
import { DISTANCIA_AL_BORDE, ladoAMedida, RADIO_MARCA } from './amarres.ts';
import { contornoRejilla } from './calcular.ts';
import { ANCHO_RANURA, ranurasDesague, trazoRanura } from './desagues.ts';
import { caja, distancia, girar, letraEsquina } from './geometria.ts';
import { notaFabricacion } from './nota.ts';
import type { CalculoPiscina, FichaPiscina, Punto, RejillaPiscina } from './tipos.ts';

type Zona = { x0: number; y0: number; x1: number; y1: number };
type Cota = LienzoEnrollable['cotas'][number];
type Texto = LienzoEnrollable['textos'][number];
type Segmento = [Punto, Punto];
type Obb = [Punto, Punto, Punto, Punto];

const ESTILO_COTA = 'XERA 20';
const ANCHO_CINTA = 2.5;
const SALIDA_CINTA = 12;
const ANCHO_CARRACA = 5;
const LARGO_CARRACA = 9;

const MATERIAL_REJILLA: Record<RejillaPiscina['material'], string> = {
  PANPISCINA: '3ª AZUL',
  SEDOCRAZ15P300: 'SEDOCROM AZUL',
  cliente: 'LA TRAE EL CLIENTE',
};

const vacio = (): LienzoEnrollable => ({
  lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [],
});

const numEs = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false });
const normalizar = ([x, y]: Punto): Punto => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

/** Ángulo en (-90°, 90°] para que los textos y cotas inclinadas se lean siempre derechos. */
function anguloLegible(dx: number, dy: number): number {
  let a = (Math.atan2(dy, dx) * 180) / Math.PI;
  while (a > 90 + 1e-6) a -= 180;
  while (a <= -90 + 1e-6) a += 180;
  return Math.abs(a) < 1e-6 ? 0 : a;
}

/** Ordena dos puntos para que el vector a → b quede en orientación legible. */
function ordenarLegible(p1: Punto, p2: Punto): [Punto, Punto] {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  return dx < -1e-6 || (Math.abs(dx) <= 1e-6 && dy < 0) ? [p2, p1] : [p1, p2];
}

/** Giro sin espejo que deja la caja lo más apaisada posible probando los ángulos de los lados. */
function anguloApaisado(hecha: Punto[], esRectangulo: boolean): number {
  if (esRectangulo) {
    const c = caja(hecha);
    return c.x1 - c.x0 >= c.y1 - c.y0 ? 0 : -90;
  }
  const candidatos: number[] = [];
  for (let i = 0; i < hecha.length; i++) {
    const a = hecha[i], b = hecha[(i + 1) % hecha.length];
    const g = (-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    candidatos.push(g, g + 90);
  }
  let mejorGiro = 0, mejorRazon = -1;
  for (const g of candidatos) {
    const c = caja(girar(hecha, g));
    const w = c.x1 - c.x0, h = c.y1 - c.y0;
    if (w + 1e-6 < h) continue;
    const razon = w / (h || 1);
    if (razon > mejorRazon + 1e-6) {
      mejorRazon = razon;
      mejorGiro = g;
    }
  }
  return mejorGiro;
}

/** Caja orientada (4 esquinas) de un texto en cm, con margen opcional por lado. */
function obbTexto(t: Pick<Texto, 'x' | 'y' | 'h' | 'valor' | 'giro' | 'centrado' | 'ancla'>, margen = 0): Obb {
  const w = anchoArial(t.valor, t.h), h = t.h;
  const ancla = t.ancla ?? (t.centrado ? 5 : 7);
  let x0 = 0, x1 = w, y0 = 0, y1 = h;
  if (ancla === 5) { x0 = -w / 2; x1 = w / 2; y0 = -h / 2; y1 = h / 2; }
  else if (ancla === 1) { x0 = 0; x1 = w; y0 = -h; y1 = 0; }
  else if (ancla === 4) { x0 = 0; x1 = w; y0 = -h / 2; y1 = h / 2; }
  x0 -= margen; x1 += margen; y0 -= margen; y1 += margen;
  const a = ((t.giro ?? 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const poner = (lx: number, ly: number): Punto => [t.x + lx * c - ly * s, t.y + lx * s + ly * c];
  return [poner(x0, y0), poner(x1, y0), poner(x1, y1), poner(x0, y1)];
}

/** Geometría real de una cota en cm usando el mismo cálculo que el DXF. */
function geoCotaCm(c: Cota, margenTexto = 0) {
  const enM = {
    ...c,
    x1: c.x1 / 100, y1: c.y1 / 100, x2: c.x2 / 100, y2: c.y2 / 100,
    d: c.d / 100,
    ...(c.alineada ? { desvio: (c.desvio ?? 0) / 100 } : {}),
    ...(c.posicionTexto ? { posicionTexto: [c.posicionTexto[0] / 100, c.posicionTexto[1] / 100] } : {}),
  };
  const g = geometriaCota(enM);
  const aCm = (p: number[]): Punto => [p[0] * 100, p[1] * 100];
  const h = g.e.texto * 100;
  const obb = obbTexto({ x: g.tx * 100, y: g.ty * 100, h, valor: g.texto, giro: g.giro, centrado: true }, margenTexto);
  const segmentos: Segmento[] = [...g.referencias, ...g.bases].map(([p, q]) => [aCm(p), aCm(q)]);
  return { texto: g.texto, tx: g.tx * 100, ty: g.ty * 100, h, giro: g.giro, obb, segmentos };
}

/** Referencias y línea base entera de una cota (sin partir), para reservar su trayectoria completa. */
function trayectoriaCotaCm(c: Cota): Segmento[] {
  const g = geoCotaCm(c);
  if (g.segmentos.length <= 3) return g.segmentos;
  // Las referencias van primero y las dos mitades de la línea base al final.
  const refs = g.segmentos.slice(0, -2);
  const [izq, der] = g.segmentos.slice(-2);
  return [...refs, [izq[0], der[1]]];
}

function poligonosSeTocan(a: Punto[], b: Punto[]): boolean {
  const ejes = (p: Punto[]) => p.map((q, i) => {
    const r = p[(i + 1) % p.length];
    return [-(r[1] - q[1]), r[0] - q[0]] as Punto;
  });
  for (const [ex, ey] of [...ejes(a), ...ejes(b)]) {
    const pa = a.map(([x, y]) => x * ex + y * ey);
    const pb = b.map(([x, y]) => x * ex + y * ey);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
  }
  return true;
}

function dentroConvexo(p: Punto, poly: Punto[]): boolean {
  let pos = false, neg = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (cr > 1e-6) pos = true;
    else if (cr < -1e-6) neg = true;
    if (pos && neg) return false;
  }
  return true;
}

function puntoEnPoligono([x, y]: Punto, poly: Punto[]): boolean {
  let dentro = false;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    if ((y1 > y) !== (y2 > y) && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) dentro = !dentro;
  }
  return dentro;
}

function segmentosSeCruzan(a: Punto, b: Punto, c: Punto, d: Punto): boolean {
  const cruz = (p: Punto, q: Punto, r: Punto) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const enCaja = (p: Punto, q: Punto, r: Punto) =>
    r[0] >= Math.min(p[0], q[0]) - 1e-6 && r[0] <= Math.max(p[0], q[0]) + 1e-6
    && r[1] >= Math.min(p[1], q[1]) - 1e-6 && r[1] <= Math.max(p[1], q[1]) + 1e-6;
  const d1 = cruz(c, d, a), d2 = cruz(c, d, b), d3 = cruz(a, b, c), d4 = cruz(a, b, d);
  if (((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6))
    && ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))) return true;
  if (Math.abs(d1) <= 1e-6 && enCaja(c, d, a)) return true;
  if (Math.abs(d2) <= 1e-6 && enCaja(c, d, b)) return true;
  if (Math.abs(d3) <= 1e-6 && enCaja(a, b, c)) return true;
  if (Math.abs(d4) <= 1e-6 && enCaja(a, b, d)) return true;
  return false;
}

function segmentoTocaConvexo(s: Segmento, poly: Punto[]): boolean {
  if (dentroConvexo(s[0], poly) || dentroConvexo(s[1], poly)) return true;
  for (let i = 0; i < poly.length; i++) {
    if (segmentosSeCruzan(s[0], s[1], poly[i], poly[(i + 1) % poly.length])) return true;
  }
  return false;
}

interface Obstaculos {
  segmentos: Segmento[];
  zonas: Punto[][];
  textos: Obb[];
}

function cajasSeTocan(a: Punto[], b: Punto[]): boolean {
  let ax0 = Infinity, ay0 = Infinity, ax1 = -Infinity, ay1 = -Infinity;
  for (const [x, y] of a) {
    if (x < ax0) ax0 = x;
    if (x > ax1) ax1 = x;
    if (y < ay0) ay0 = y;
    if (y > ay1) ay1 = y;
  }
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const [x, y] of b) {
    if (x < bx0) bx0 = x;
    if (x > bx1) bx1 = x;
    if (y < by0) by0 = y;
    if (y > by1) by1 = y;
  }
  return ax1 > bx0 + 1e-6 && bx1 > ax0 + 1e-6 && ay1 > by0 + 1e-6 && by1 > ay0 + 1e-6;
}

function choca(obb: Obb, obs: Obstaculos, segmentosExtra: Segmento[] = []): boolean {
  for (const z of obs.zonas) if (cajasSeTocan(obb, z) && poligonosSeTocan(obb, z)) return true;
  for (const t of obs.textos) if (cajasSeTocan(obb, t) && poligonosSeTocan(obb, t)) return true;
  for (const s of obs.segmentos) if (cajasSeTocan(obb, s) && segmentoTocaConvexo(s, obb)) return true;
  for (const s of segmentosExtra) if (cajasSeTocan(obb, s) && segmentoTocaConvexo(s, obb)) return true;
  return false;
}

function lineasChocanTextos(segs: Segmento[], obs: Obstaculos): boolean {
  for (const s of segs) {
    for (const t of obs.textos) {
      if (cajasSeTocan(s, t) && segmentoTocaConvexo(s, t)) return true;
    }
  }
  return false;
}

/** Construye una cota en XERA 20 con alturaTexto en metros y dirección orientada hacia nOut. */
function crearCota(p1: Punto, p2: Punto, nOut: Punto, dist: number, T: number): Cota {
  const [a, b] = ordenarLegible(p1, p2);
  const valor = distancia(a, b);
  const base = { capa: 'cotas', estilo: ESTILO_COTA, x1: a[0], y1: a[1], x2: b[0], y2: b[1], valor, alturaTexto: T / 100 };
  if (Math.abs(a[1] - b[1]) < 1e-4) {
    const signo = nOut[1] === 0 ? 1 : Math.sign(nOut[1]);
    return { ...base, giro: 0, d: a[1] + signo * dist };
  }
  if (Math.abs(a[0] - b[0]) < 1e-4) {
    const signo = nOut[0] === 0 ? 1 : Math.sign(nOut[0]);
    return { ...base, giro: 90, d: a[0] + signo * dist };
  }
  const ux = (b[0] - a[0]) / valor, uy = (b[1] - a[1]) / valor;
  const signo = -uy * nOut[0] + ux * nOut[1] >= 0 ? 1 : -1;
  return { ...base, giro: 0, d: 0, alineada: true, desvio: signo * dist };
}

/** Rectángulo orientado con origen en `inicio`, largo a lo largo de `dir` y centrado en `ancho`. */
function rectanguloOrientado(inicio: Punto, dir: Punto, largo: number, ancho: number): Punto[] {
  const perp: Punto = [-dir[1], dir[0]];
  const m = ancho / 2;
  return [
    [inicio[0] - perp[0] * m, inicio[1] - perp[1] * m],
    [inicio[0] + perp[0] * m, inicio[1] + perp[1] * m],
    [inicio[0] + perp[0] * m + dir[0] * largo, inicio[1] + perp[1] * m + dir[1] * largo],
    [inicio[0] - perp[0] * m + dir[0] * largo, inicio[1] - perp[1] * m + dir[1] * largo],
  ];
}

function agregarCotaObs(c: Cota, obs: Obstaculos) {
  const g = geoCotaCm(c, 0);
  obs.segmentos.push(...g.segmentos);
  obs.textos.push(g.obb);
}

/** Comprueba que una cota no pise obstáculos; si su texto choca, busca una posicionTexto libre junto a su línea. */
function ajustarTextoCota(
  cota: Cota,
  nPref: Punto,
  T: number,
  obs: Obstaculos,
  otrosSegmentos: Segmento[] = [],
  permitirHorizontal = false,
): Cota | null {
  const margen = Math.max(1.5, 0.1 * T);
  const g0 = geoCotaCm(cota, margen);
  const g0Propio = geoCotaCm(cota, 0);
  const propiosChocan = g0.segmentos.some(s => segmentoTocaConvexo(s, g0Propio.obb));
  if (!propiosChocan && !lineasChocanTextos(g0.segmentos, obs) && !choca(g0.obb, obs, otrosSegmentos)) return cota;

  const [a, b] = [[cota.x1, cota.y1] as Punto, [cota.x2, cota.y2] as Punto];
  const largo = distancia(a, b) || 1;
  const u: Punto = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo];
  const nIzq: Punto = [-u[1], u[0]];
  const dirPref = nIzq[0] * nPref[0] + nIzq[1] * nPref[1] >= 0 ? nIzq : ([-nIzq[0], -nIzq[1]] as Punto);
  const dirOp: Punto = [-dirPref[0], -dirPref[1]];

  // Punto base sobre la línea de cota en el medio del tramo.
  let baseMedio: Punto;
  if (cota.alineada) {
    const dev = cota.desvio ?? 0;
    baseMedio = [(a[0] + b[0]) / 2 + nIzq[0] * dev, (a[1] + b[1]) / 2 + nIzq[1] * dev];
  } else if (cota.giro === 90) {
    baseMedio = [cota.d, (a[1] + b[1]) / 2];
  } else {
    baseMedio = [(a[0] + b[0]) / 2, cota.d];
  }

  const desplS = [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.65, -0.65, 0.9, -0.9, 1.2, -1.2];
  const desplN = [0.85 * T, 1.2 * T, 1.65 * T, 2.2 * T, 2.9 * T, 3.8 * T];
  const orientaciones = permitirHorizontal ? [false, true] : [false];

  for (const textoHorizontal of orientaciones) {
    for (const dn of desplN) {
      for (const dir of [dirPref, dirOp]) {
        for (const ds of desplS) {
          const pt: Punto = [
            baseMedio[0] + u[0] * (ds * largo) + dir[0] * dn,
            baseMedio[1] + u[1] * (ds * largo) + dir[1] * dn,
          ];
          const candidata: Cota = { ...cota, posicionTexto: pt, ...(textoHorizontal ? { textoHorizontal: true } : {}) };
          const g = geoCotaCm(candidata, margen);
          const gPropio = geoCotaCm(candidata, 0);
          if (g.segmentos.some(s => segmentoTocaConvexo(s, gPropio.obb))) continue;
          if (lineasChocanTextos(g.segmentos, obs)) continue;
          if (!choca(g.obb, obs, otrosSegmentos)) return candidata;
        }
      }
    }
  }
  return null;
}

/** Envuelve cada elemento de las notas al ancho máximo disponible. */
function ajustarNotas(notas: string[], anchoMax: number, alto: number): string[] {
  const salida: string[] = [];
  for (const original of notas) {
    const limpio = textoSeguro(original);
    if (!limpio) continue;
    let actual = '';
    for (const palabra of limpio.split(/\s+/)) {
      const junta = actual ? `${actual} ${palabra}` : palabra;
      if (actual && anchoArial(junta, alto) > anchoMax) {
        salida.push(actual);
        actual = palabra;
      } else actual = junta;
    }
    if (actual) salida.push(actual);
  }
  return salida;
}

/** Caja global exacta de todas las entidades dibujadas en el lienzo. */
function cajaLienzo(lienzo: LienzoEnrollable): Zona {
  const puntos: Punto[] = [];
  for (const l of lienzo.lineas) puntos.push([l.x1, l.y1], [l.x2, l.y2]);
  for (const p of lienzo.polilineas) {
    puntos.push(...p.puntos);
    // Las ranuras llevan semicírculos en sus puntas que sobresalen r = ANCHO_RANURA / 2.
    if (p.curvas?.some(v => v !== 0)) {
      const c = caja(p.puntos);
      const r = ANCHO_RANURA / 2;
      puntos.push([c.x0 - r, c.y0 - r], [c.x1 + r, c.y1 + r]);
    }
  }
  for (const c of lienzo.circulos) puntos.push([c.x - c.r, c.y - c.r], [c.x + c.r, c.y + c.r]);
  for (const t of lienzo.textos) puntos.push(...obbTexto(t));
  for (const c of lienzo.cotas) {
    const g = geoCotaCm(c);
    puntos.push([c.x1, c.y1], [c.x2, c.y2], ...g.obb);
    for (const [a, b] of g.segmentos) puntos.push(a, b);
  }
  return caja(puntos);
}

export function dibujarAlzadoPiscina(
  ficha: FichaPiscina,
  calculo: CalculoPiscina,
  letra: string,
  identificar = false,
): { lienzo: LienzoEnrollable; zona: Zona } {
  if (!calculo.hecha.length) {
    return { lienzo: vacio(), zona: { x0: 0, y0: 0, x1: 0, y1: 0 } };
  }

  const esRect = ficha.forma.tipo === 'rectangulo';
  const giroBase = anguloApaisado(calculo.hecha, esRect);
  const base = caja(girar(calculo.hecha, giroBase));
  const poner = (pts: Punto[]): Punto[] => girar(pts, giroBase).map(([x, y]): Punto => [x - base.x0, y - base.y0]);

  const hecha = poner(calculo.hecha);
  const n = hecha.length;
  const ch = caja(hecha);
  const W = ch.x1 - ch.x0, H = ch.y1 - ch.y0;
  const T = Math.max(12, Math.max(W, H) / 55);
  const margen = Math.max(1.5, 0.12 * T);

  const lienzo = vacio();
  const obs: Obstaculos = { segmentos: [], zonas: [], textos: [] };

  const agregarPolilinea = (capa: string, puntos: Punto[], cerrada: boolean, curvas?: number[]) => {
    lienzo.polilineas.push({ capa, puntos, cerrada, ...(curvas ? { curvas } : {}) });
    const lim = cerrada ? puntos.length : puntos.length - 1;
    for (let i = 0; i < lim; i++) obs.segmentos.push([puntos[i], puntos[(i + 1) % puntos.length]]);
  };
  const agregarTexto = (t: Texto) => {
    lienzo.textos.push(t);
    obs.textos.push(obbTexto(t, 0));
  };
  const agregarCota = (c: Cota) => {
    lienzo.cotas.push(c);
    agregarCotaObs(c, obs);
  };

  // Unitarios y normales exteriores de cada lado de la lona hecha (antihorario → exterior a la derecha).
  const ladoU = hecha.map((p, i): Punto => normalizar([hecha[(i + 1) % n][0] - p[0], hecha[(i + 1) % n][1] - p[1]]));
  const ladoNOut = ladoU.map(([ux, uy]): Punto => [uy, -ux]);
  const bisectrizOut = hecha.map((_, i): Punto => {
    const prev = ladoNOut[(i + n - 1) % n], next = ladoNOut[i];
    const suma: Punto = [prev[0] + next[0], prev[1] + next[1]];
    return Math.hypot(suma[0], suma[1]) < 1e-6 ? next : normalizar(suma);
  });

  // 1. Lona hecha (DISCO1).
  agregarPolilinea('DISCO1', hecha, true);

  // 2. Hueco del vaso (ejes).
  const hueco = calculo.hueco ? poner(calculo.hueco) : null;
  if (hueco) agregarPolilinea('ejes', hueco, true);

  // 3. Línea del refuerzo (curv).
  const refuerzo = calculo.refuerzo ? poner(calculo.refuerzo) : null;
  if (refuerzo) agregarPolilinea('curv', refuerzo, true);

  // 4. Rejilla (ROTULADOR) y ranuras (CUTTER con bulge 1 en las puntas).
  const rejOrig = ficha.rejilla ? contornoRejilla(calculo.hecha, ficha.rejilla) : null;
  const rejilla = rejOrig ? poner(rejOrig) : null;
  if (rejilla) {
    agregarPolilinea('ROTULADOR', rejilla, true);
    obs.zonas.push(rejilla);
    for (const r of ranurasDesague(ficha, calculo, calculo.reparto)) {
      const { puntos, curvas } = trazoRanura(r);
      // Las ranuras caen enteras dentro del rectángulo de la rejilla, que ya está en obs.zonas.
      lienzo.polilineas.push({ capa: 'CUTTER', puntos: poner(puntos), cerrada: true, curvas });
    }
  }

  // 5. Mordazas: círculos (ROTULADOR), cintas (referencia-1) y carracas en esquinas.
  const esquinas = poner(calculo.esquinas);
  const intermedias = calculo.intermedias.map(poner);
  const tieneMordazas = ficha.amarre.tipo === 'mordaza' && esquinas.length > 0;
  if (tieneMordazas) {
    const esCarraca = ficha.amarre.tipo === 'mordaza' && ficha.amarre.esquinas === 'carraca';
    esquinas.forEach((p, i) => {
      lienzo.circulos.push({ capa: 'ROTULADOR', x: p[0], y: p[1], r: RADIO_MARCA });
      const dir = bisectrizOut[i];
      const dBorde = distancia(p, hecha[i]);
      agregarPolilinea('referencia-1', rectanguloOrientado(p, dir, dBorde + SALIDA_CINTA, ANCHO_CINTA), true);
      if (esCarraca) {
        const inicioCarraca: Punto = [p[0] + dir[0] * (dBorde + (SALIDA_CINTA - LARGO_CARRACA) / 2),
          p[1] + dir[1] * (dBorde + (SALIDA_CINTA - LARGO_CARRACA) / 2)];
        agregarPolilinea('referencia-1', rectanguloOrientado(inicioCarraca, dir, LARGO_CARRACA, ANCHO_CARRACA), true);
      }
    });
    intermedias.forEach((pts, i) => {
      const dir = ladoNOut[i];
      for (const p of pts) {
        lienzo.circulos.push({ capa: 'ROTULADOR', x: p[0], y: p[1], r: RADIO_MARCA });
        agregarPolilinea('referencia-1', rectanguloOrientado(p, dir, DISTANCIA_AL_BORDE + SALIDA_CINTA, ANCHO_CINTA), true);
      }
    });
  }

  // 6a. Líneas finas de las diagonales desde A en polígonos (se registran antes de ubicar textos interiores).
  const diagonales: Array<[Punto, Punto]> = [];
  if (!esRect) {
    for (let j = 2; j <= n - 2; j++) {
      const a = hecha[0], b = hecha[j];
      lienzo.lineas.push({ capa: 'cotas', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
      obs.segmentos.push([a, b]);
      diagonales.push([a, b]);
    }
  }

  const { amarre } = ficha;
  const aMedida = hecha.map((_, i) => amarre.tipo === 'mordaza' && ladoAMedida(amarre, i) !== null);

  // 6b. Cotas exteriores: separación de mordazas y cada lado de la lona hecha.
  const baseCinta = tieneMordazas ? SALIDA_CINTA : 0;
  const llevaCotaMordaza = hecha.map((_, i) => {
    // Las puestas a medida no llevan una separación común: sus medidas van en la nota.
    if (!tieneMordazas || aMedida[i]) return false;
    if (!esRect) return true;
    // En lados iguales y opuestos del rectángulo basta una cota de mordazas.
    if (i >= 2 && !aMedida[i - 2] && intermedias[i].length === intermedias[i - 2].length) return false;
    return true;
  });

  // Se preparan las cotas exteriores en dos pasadas para que en esquinas entrantes ningún texto pise la línea vecina.
  const cotasExt: Array<{ cota: Cota; nOut: Punto }> = [];
  const dLadoPorLado: number[] = [];

  for (let i = 0; i < n; i++) {
    const nOut = ladoNOut[i];
    // En el rectángulo cada medida va una sola vez, en el lado contrario a la separación de mordazas.
    const llevaCotaLado = !esRect || i >= 2;
    let dLado = baseCinta + 1.15 * T;
    if (llevaCotaMordaza[i]) {
      const pts = [esquinas[i], ...intermedias[i], esquinas[(i + 1) % n]];
      if (pts.length >= 2) {
        const k = Math.floor((pts.length - 1) / 2);
        const dMordaza = DISTANCIA_AL_BORDE + SALIDA_CINTA + 1.05 * T;
        const cMord = crearCota(pts[k], pts[k + 1], nOut, dMordaza, T);
        const gM = geoCotaCm(cMord);
        // Si el número no cabe entre dos mordazas seguidas, la cota del lado se separa algo más.
        const textoFuera = gM.segmentos.length <= 3;
        cotasExt.push({ cota: cMord, nOut });
        dLado = llevaCotaLado ? baseCinta + (textoFuera ? 3.2 : 2.65) * T : dMordaza;
      }
    }
    dLadoPorLado[i] = dLado;
    if (llevaCotaLado) cotasExt.push({ cota: crearCota(hecha[i], hecha[(i + 1) % n], nOut, dLado, T), nOut });
  }

  // Pasada 2: reservar la trayectoria entera de cada cota exterior para que ningún texto pise una línea vecina.
  const segsExtPorCota = cotasExt.map(({ cota }) => trayectoriaCotaCm(cota));
  for (let i = 0; i < cotasExt.length; i++) {
    const otros = segsExtPorCota.flatMap((segs, j) => (j === i ? [] : segs));
    const ajustada = ajustarTextoCota(cotasExt[i].cota, cotasExt[i].nOut, T, obs, otros, true) ?? cotasExt[i].cota;
    segsExtPorCota[i] = geoCotaCm(ajustada).segmentos;
    agregarCota(ajustada);
  }

  // 7. Letras de esquinas (A, B, C…) por fuera en polígonos y cuando la nota nombra los lados.
  if (!esRect || aMedida.some(Boolean)) {
    const radios = [baseCinta + 0.95 * T, baseCinta + 1.5 * T, baseCinta + 2.2 * T, baseCinta + 3.0 * T, baseCinta + 4.0 * T];
    const angulos = [0, 18, -18, 36, -36, 54, -54, 72, -72];
    for (let i = 0; i < n; i++) {
      const valor = letraEsquina(i);
      const b = bisectrizOut[i];
      let puesto: Texto | null = null;
      for (const r of radios) {
        for (const da of angulos) {
          const rad = (da * Math.PI) / 180, cs = Math.cos(rad), sn = Math.sin(rad);
          const dir: Punto = [b[0] * cs - b[1] * sn, b[0] * sn + b[1] * cs];
          const cand: Texto = { capa: 'texto', valor, x: hecha[i][0] + dir[0] * r, y: hecha[i][1] + dir[1] * r, h: T, centrado: true };
          const obb = obbTexto(cand, margen);
          if (obb.some(p => puntoEnPoligono(p, hecha))) continue;
          if (!choca(obb, obs)) { puesto = cand; break; }
        }
        if (puesto) break;
      }
      agregarTexto(puesto ?? { capa: 'texto', valor, x: hecha[i][0] + b[0] * (baseCinta + 1.5 * T), y: hecha[i][1] + b[1] * (baseCinta + 1.5 * T), h: T, centrado: true });
    }
  }

  // 8. «LADO CASA» por fuera del lado indicado, paralelo a él.
  if (ficha.ladoCasa != null && ficha.ladoCasa >= 0 && ficha.ladoCasa < n) {
    const i = ficha.ladoCasa;
    const a = hecha[i], b = hecha[(i + 1) % n];
    const u = ladoU[i], nOut = ladoNOut[i], largo = distancia(a, b);
    const giro = anguloLegible(u[0], u[1]);
    const medio: Punto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const dBase = dLadoPorLado[i] + 1.25 * T;
    let puesto: Texto | null = null;
    for (const extra of [0, 0.5 * T, 1.1 * T, 1.8 * T, 2.6 * T]) {
      for (const ds of [0, 0.15, -0.15, 0.3, -0.3]) {
        const cand: Texto = {
          capa: 'texto', valor: 'LADO CASA',
          x: medio[0] + u[0] * (ds * largo) + nOut[0] * (dBase + extra),
          y: medio[1] + u[1] * (ds * largo) + nOut[1] * (dBase + extra),
          h: T, giro, centrado: true,
        };
        if (!choca(obbTexto(cand, margen), obs)) { puesto = cand; break; }
      }
      if (puesto) break;
    }
    agregarTexto(puesto ?? { capa: 'texto', valor: 'LADO CASA', x: medio[0] + nOut[0] * dBase, y: medio[1] + nOut[1] * dBase, h: T, giro, centrado: true });
  }

  // 4b. Cotas (largo, ancho, distancia al lado) y rótulo de la rejilla (antes de DERECHO para que este los esquive).
  if (rejilla && ficha.rejilla) {
    const r = ficha.rejilla;
    const [r0, r1, r2, r3] = rejilla;
    const uRej = normalizar([r1[0] - r0[0], r1[1] - r0[1]]);
    const nInRej: Punto = [-uRej[1], uRej[0]];
    const nOutRej: Punto = [uRej[1], -uRej[0]];

    // Cota de largo de la rejilla (por fuera de su borde superior o inferior).
    let cotaLargo: Cota | null = null;
    for (const [p1, p2, dir] of [[r3, r2, nInRej], [r0, r1, nOutRej]] as const) {
      for (const dist of [1.05 * T, 1.55 * T, 2.2 * T]) {
        const cand = crearCota(p1, p2, dir, dist, T);
        const ok = ajustarTextoCota(cand, dir, T, obs);
        if (ok) { cotaLargo = ok; break; }
      }
      if (cotaLargo) break;
    }
    agregarCota(cotaLargo ?? crearCota(r3, r2, nInRej, 1.05 * T, T));

    // Cota de ancho de la rejilla (por fuera de uno de sus extremos).
    let cotaAncho: Cota | null = null;
    for (const [p1, p2, dir] of [[r1, r2, uRej], [r0, r3, [-uRej[0], -uRej[1]] as Punto]] as const) {
      for (const dist of [1.05 * T, 1.7 * T, 2.5 * T]) {
        const cand = crearCota(p1, p2, dir, dist, T);
        const ok = ajustarTextoCota(cand, dir, T, obs, [], true);
        if (ok) { cotaAncho = ok; break; }
      }
      if (cotaAncho) break;
    }
    agregarCota(cotaAncho ?? crearCota(r1, r2, uRej, 1.05 * T, T));

    // Cota de distancia al lado de la rejilla.
    let cotaDist: Cota | null = null;
    for (const frac of [0.16, 0.84, 0.28, 0.72, 0.5, 0.08, 0.92]) {
      const q: Punto = [r0[0] + (r1[0] - r0[0]) * frac, r0[1] + (r1[1] - r0[1]) * frac];
      const p: Punto = [q[0] + nOutRej[0] * r.distancia, q[1] + nOutRej[1] * r.distancia];
      const cand = crearCota(p, q, uRej, 0, T);
      const ok = ajustarTextoCota(cand, uRej, T, obs, [], true);
      if (ok) { cotaDist = ok; break; }
    }
    agregarCota(cotaDist ?? crearCota([r0[0] + nOutRej[0] * r.distancia, r0[1] + nOutRej[1] * r.distancia], r0, uRej, 0, T));

    // Rótulo de la rejilla: «REJILLA 767 × 30» con su material, junto a la rejilla sin pisarla.
    const linea1 = textoSeguro(`REJILLA ${numEs(r.largo)} × ${numEs(r.ancho)}`);
    const linea2 = textoSeguro(MATERIAL_REJILLA[r.material]);
    const junta = `${linea1} · ${linea2}`;
    const giroRej = anguloLegible(uRej[0], uRej[1]);
    const centroRej: Punto = [(r0[0] + r2[0]) / 2, (r0[1] + r2[1]) / 2];
    let colocado = false;
    for (const hRej of [0.8 * T, 0.68 * T, 0.55 * T]) {
      for (const modo of ['una', 'dos'] as const) {
        for (const dir of [nOutRej, nInRej]) {
          for (const extra of [0.75 * hRej + 3, 1.35 * hRej + 4, 2.2 * hRej + 5, 3.2 * hRej + 6]) {
            for (const ds of [0, 0.15, -0.15, 0.3, -0.3]) {
              const distCentro = r.ancho / 2 + extra;
              const cx = centroRej[0] + uRej[0] * (ds * r.largo) + dir[0] * distCentro;
              const cy = centroRej[1] + uRej[1] * (ds * r.largo) + dir[1] * distCentro;
              const textos: Texto[] = modo === 'una'
                ? [{ capa: 'texto', valor: junta, x: cx, y: cy, h: hRej, giro: giroRej, centrado: true }]
                : [
                    { capa: 'texto', valor: linea1, x: cx + nInRej[0] * (0.68 * hRej), y: cy + nInRej[1] * (0.68 * hRej), h: hRej, giro: giroRej, centrado: true },
                    { capa: 'texto', valor: linea2, x: cx - nInRej[0] * (0.68 * hRej), y: cy - nInRej[1] * (0.68 * hRej), h: hRej, giro: giroRej, centrado: true },
                  ];
              const obbs = textos.map(t => obbTexto(t, margen));
              if (obbs.some(o => choca(o, obs))) continue;
              if (obbs.length === 2 && poligonosSeTocan(obbs[0], obbs[1])) continue;
              for (const t of textos) agregarTexto(t);
              colocado = true;
              break;
            }
            if (colocado) break;
          }
          if (colocado) break;
        }
        if (colocado) break;
      }
      if (colocado) break;
    }
    if (!colocado) {
      agregarTexto({
        capa: 'texto', valor: junta,
        x: centroRej[0] + nOutRej[0] * (r.ancho / 2 + 1.2 * T),
        y: centroRej[1] + nOutRej[1] * (r.ancho / 2 + 1.2 * T),
        h: 0.7 * T, giro: giroRej, centrado: true,
      });
    }
  }

  // 3b. Cota del ancho del refuerzo (si existe).
  if (refuerzo && ficha.refuerzo) {
    const ordenLados = hecha.map((_, i) => i).sort((a, b) => calculo.lados[b] - calculo.lados[a]);
    let cotaRef: Cota | null = null;
    for (const i of ordenLados) {
      const u = ladoU[i], nIn: Punto = [-ladoNOut[i][0], -ladoNOut[i][1]];
      const ra = refuerzo[i], rb = refuerzo[(i + 1) % n];
      const lRef = distancia(ra, rb);
      if (lRef < 10) continue;
      for (const frac of [0.22, 0.78, 0.35, 0.65, 0.5, 0.12, 0.88]) {
        const q: Punto = [ra[0] + (rb[0] - ra[0]) * frac, ra[1] + (rb[1] - ra[1]) * frac];
        const p: Punto = [q[0] - nIn[0] * ficha.refuerzo, q[1] - nIn[1] * ficha.refuerzo];
        const cand = crearCota(p, q, u, 0, T);
        const g0 = geoCotaCm(cand, margen);
        const g0Propio = geoCotaCm(cand, 0);
        if (!g0.segmentos.some(s => segmentoTocaConvexo(s, g0Propio.obb))
          && !lineasChocanTextos(g0.segmentos, obs) && !choca(g0.obb, obs)) {
          cotaRef = cand;
          break;
        }
        for (const extra of [0.75 * T, 1.15 * T, 1.65 * T, 2.3 * T]) {
          for (const lat of [0, 0.8 * T, -0.8 * T, 1.5 * T, -1.5 * T]) {
            const pt: Punto = [q[0] + nIn[0] * extra + u[0] * lat, q[1] + nIn[1] * extra + u[1] * lat];
            for (const textoHorizontal of [true, false]) {
              const c2: Cota = { ...cand, posicionTexto: pt, ...(textoHorizontal ? { textoHorizontal: true } : {}) };
              const g2 = geoCotaCm(c2, margen);
              const g2p = geoCotaCm(c2, 0);
              if (!g2.segmentos.some(s => segmentoTocaConvexo(s, g2p.obb))
                && !lineasChocanTextos(g2.segmentos, obs) && !choca(g2.obb, obs)) {
                cotaRef = c2;
                break;
              }
            }
            if (cotaRef) break;
          }
          if (cotaRef) break;
        }
        if (cotaRef) break;
      }
      if (cotaRef) break;
    }
    if (cotaRef) agregarCota(cotaRef);
  }

  // 9. «DERECHO» grande (1,8 T) dentro de la lona, sin pisar la rejilla ni las diagonales.
  {
    const hDer = 1.8 * T;
    const centroide: Punto = [hecha.reduce((s, p) => s + p[0], 0) / n, hecha.reduce((s, p) => s + p[1], 0) / n];
    const puntosCand: Punto[] = [centroide];
    const pasosX = 24, pasosY = 20;
    for (let ix = 1; ix < pasosX; ix++) {
      for (let iy = 1; iy < pasosY; iy++) {
        puntosCand.push([ch.x0 + (W * ix) / pasosX, ch.y0 + (H * iy) / pasosY]);
      }
    }
    puntosCand.sort((a, b) => distancia(a, centroide) - distancia(b, centroide));
    const giros = [0, ...ladoU.map(([ux, uy]) => anguloLegible(ux, uy))];
    let puesto: Texto | null = null;
    for (const giro of giros) {
      for (const p of puntosCand) {
        if (!puntoEnPoligono(p, hecha)) continue;
        const cand: Texto = { capa: 'texto', valor: 'DERECHO', x: p[0], y: p[1], h: hDer, giro, centrado: true };
        const obb = obbTexto(cand, margen);
        if (!obb.every(v => puntoEnPoligono(v, hecha))) continue;
        if (!choca(obb, obs)) { puesto = cand; break; }
      }
      if (puesto) break;
    }
    agregarTexto(puesto ?? { capa: 'texto', valor: 'DERECHO', x: centroide[0], y: centroide[1], h: hDer, centrado: true });
  }

  // 6c. Cotas de las diagonales desde A en polígonos.
  for (const [p1, p2] of diagonales) {
    const [a, b] = ordenarLegible(p1, p2);
    const l = distancia(a, b) || 1;
    const u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const nIzq: Punto = [-u[1], u[0]];
    const base = crearCota(a, b, nIzq, 0, T);
    let puesta: Cota | null = null;
    for (const s of [0.55, 0.45, 0.65, 0.35, 0.74, 0.28, 0.82, 0.22]) {
      for (const dn of [0.72 * T, 1.05 * T, 1.45 * T]) {
        for (const signo of [1, -1]) {
          const pt: Punto = [a[0] + u[0] * (s * l) + nIzq[0] * (signo * dn), a[1] + u[1] * (s * l) + nIzq[1] * (signo * dn)];
          const cand: Cota = { ...base, posicionTexto: pt };
          const g = geoCotaCm(cand, margen);
          const gp = geoCotaCm(cand, 0);
          if (!g.segmentos.some(seg => segmentoTocaConvexo(seg, gp.obb))
            && !lineasChocanTextos(g.segmentos, obs) && !choca(g.obb, obs)) {
            puesta = cand;
            break;
          }
        }
        if (puesta) break;
      }
      if (puesta) break;
    }
    agregarCota(puesta ?? { ...base, posicionTexto: [a[0] + u[0] * (0.6 * l) + nIzq[0] * (0.8 * T), a[1] + u[1] * (0.6 * l) + nIzq[1] * (0.8 * T)] });
  }

  // 2b. Rótulo «HUECO DEL VASO» pequeño junto al hueco.
  if (hueco) {
    const ordenHueco = hueco.map((p, i) => ({ i, l: distancia(p, hueco[(i + 1) % hueco.length]) })).sort((a, b) => b.l - a.l);
    let puesto: Texto | null = null;
    for (const hHueco of [Math.min(0.55 * T, 10), Math.min(0.45 * T, 8.5), Math.min(0.38 * T, 7)]) {
      for (const { i } of ordenHueco) {
        const a = hueco[i], b = hueco[(i + 1) % hueco.length];
        const u = normalizar([b[0] - a[0], b[1] - a[1]]);
        const nOut: Punto = [u[1], -u[0]];
        const nIn: Punto = [-u[1], u[0]];
        const giro = anguloLegible(u[0], u[1]);
        // Primero en el pasillo entre hueco y marcas de mordaza; si no cabe, por dentro del hueco.
        const dists: Array<[Punto, number]> = [
          [nOut, Math.max(hHueco * 0.7 + 2, (ficha.aumento - (tieneMordazas ? DISTANCIA_AL_BORDE : 0)) / 2)],
          [nIn, hHueco * 0.8 + 3],
          [nIn, hHueco * 1.4 + 4],
          [nIn, (ficha.refuerzo > ficha.aumento ? ficha.refuerzo - ficha.aumento : 0) + hHueco * 0.85 + 3],
        ];
        for (const [dir, d] of dists) {
          for (const frac of [0.5, 0.32, 0.68, 0.22, 0.78]) {
            const p: Punto = [a[0] + (b[0] - a[0]) * frac + dir[0] * d, a[1] + (b[1] - a[1]) * frac + dir[1] * d];
            const cand: Texto = { capa: 'texto', valor: 'HUECO DEL VASO', x: p[0], y: p[1], h: hHueco, giro, centrado: true };
            if (!choca(obbTexto(cand, Math.min(margen, 1.5)), obs)) { puesto = cand; break; }
          }
          if (puesto) break;
        }
        if (puesto) break;
      }
      if (puesto) break;
    }
    if (puesto) agregarTexto(puesto);
  }

  // Caja actual antes de poner «LONA X» encima y las notas debajo.
  const actual = cajaLienzo(lienzo);
  const anchoDibujo = Math.max(actual.x1 - actual.x0, 200);

  // 11. Si identificar, «LONA » + letra encima, a la izquierda.
  if (identificar) {
    agregarTexto({
      capa: 'texto', valor: textoSeguro(`LONA ${letra}`),
      x: actual.x0, y: actual.y1 + 0.7 * T, h: 1.2 * T,
    });
  }

  // 10. Debajo, notaFabricacion(ficha, calculo) alineada a la izquierda.
  const lineasNota = ajustarNotas(notaFabricacion(ficha, calculo), anchoDibujo, T);
  const yInicioNota = actual.y0 - 0.8 * T - T;
  lineasNota.forEach((valor, idx) => {
    agregarTexto({ capa: 'texto', valor, x: actual.x0, y: yInicioNota - idx * 1.45 * T, h: T });
  });

  // Caja final exacta con margen pequeño (< 2 T por lado).
  const total = cajaLienzo(lienzo);
  const aire = 0.5 * T;
  return {
    lienzo,
    zona: { x0: total.x0 - aire, y0: total.y0 - aire, x1: total.x1 + aire, y1: total.y1 + aire },
  };
}
