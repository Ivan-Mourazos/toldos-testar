import { number, value, values } from '../dxf.ts';
import type { EntidadDxf } from '../tipos.ts';
import { anclaTexto, aplicar, tramoPolilinea, vertices } from './hornear.ts';
import { cajaDe } from './marco.ts';
import type { Caja, P, Pieza } from './tipos.ts';

function puntos(e: EntidadDxf, x: number, y: number): P[] {
  const xs = values(e, x), ys = values(e, y);
  if (xs.length !== ys.length) throw new Error('Coordenadas incompletas');
  return xs.map((dato, i) => {
    const p = { x: Number(dato), y: Number(ys[i]) };
    if (!dato || !ys[i] || !Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error('Coordenadas inválidas');
    return p;
  });
}

function punto(e: EntidadDxf, codigo: number): P | undefined {
  const ps = puntos(e, codigo, codigo + 10);
  if (ps.length > 1) throw new Error('Punto repetido');
  return ps[0];
}

function rectangulo(p: P, dx: number, dy = dx): P[] {
  return [
    { x: p.x - dx, y: p.y - dy }, { x: p.x - dx, y: p.y + dy },
    { x: p.x + dx, y: p.y - dy }, { x: p.x + dx, y: p.y + dy },
  ];
}

function esquinas({ x0, x1, y0, y1 }: Caja): P[] {
  return [{ x: x0, y: y0 }, { x: x0, y: y1 }, { x: x1, y: y0 }, { x: x1, y: y1 }];
}

function cajaPuntos(ps: P[], m?: EntidadDxf['transformacion']): Caja | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of ps) {
    const q = m ? aplicar(m, p) : p;
    x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x);
    y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
  }
  return [x0, y0, x1, y1].every(Number.isFinite) ? { x0, y0, x1, y1 } : null;
}

function normal(e: EntidadDxf): number[] {
  const n = [number(e, 210), number(e, 220), number(e, 230, 1)];
  const largo = Math.hypot(...n);
  if (!(largo > 0) || !Number.isFinite(largo)) throw new Error('Normal inválida');
  return n.map(v => v / largo);
}

function puntosElipse(e: EntidadDxf): P[] {
  const c = punto(e, 10), a = punto(e, 11);
  const ratio = number(e, 40);
  if (!c || !a || !(ratio > 0 && ratio <= 1)) return [];
  const z = number(e, 31);
  const [nx, ny, nz] = normal(e);
  // El semieje menor es la normal cruzada con el mayor, por la razón de ejes.
  const bx = ratio * (ny * z - nz * a.y), by = ratio * (nz * a.x - nx * z);
  return rectangulo(c, Math.hypot(a.x, bx), Math.hypot(a.y, by));
}

function puntosImagen(e: EntidadDxf): P[] {
  const p = punto(e, 10), u = punto(e, 11), v = punto(e, 12);
  const ancho = number(e, 13), alto = number(e, 23);
  if (!p || !u || !v || ancho <= 0 || alto <= 0) return [];
  const transformar = (i: number, j: number): P =>
    ({ x: p.x + i * u.x + j * v.x, y: p.y + i * u.y + j * v.y });
  const completa = [0, ancho].flatMap(i => [0, alto].map(j => transformar(i, j)));
  const contorno = puntos(e, 14, 24);
  if (number(e, 91, contorno.length) !== contorno.length) return [];
  if (!contorno.length) return completa;
  const caja = cajaPuntos(contorno);
  if (!caja) return [];
  // El contorno de píxeles se mide desde el centro del píxel superior izquierdo.
  return [...completa, ...esquinas(caja).map(q => transformar(q.x + 0.5, alto - q.y - 0.5))];
}

function puntosSpline(e: EntidadDxf): P[] {
  const controles = puntos(e, 10, 20), pesos = values(e, 41).map(Number);
  const n = number(e, 73, controles.length);
  if (controles.length < 2 || n !== controles.length
    || (pesos.length && pesos.length !== n) || pesos.some(v => !(v > 0) || !Number.isFinite(v))) return [];
  // Una B-spline con pesos positivos está dentro de la envolvente de sus controles.
  return [...controles, ...puntos(e, 11, 21)];
}

function puntosHelice(e: EntidadDxf): P[] {
  const inicio = e.pairs.findIndex(([c, v]) => c === 100 && v === 'AcDbSpline');
  const fin = e.pairs.findIndex(([c, v]) => c === 100 && v === 'AcDbHelix');
  if (inicio < 0 || fin <= inicio) return [];
  const spline = { ...e, pairs: e.pairs.slice(inicio + 1, fin) };
  const grado = number(spline, 71), n = number(spline, 73);
  const nudos = values(spline, 40).map(Number);
  if (!Number.isInteger(grado) || grado < 1 || n <= grado || nudos.length !== n + grado + 1
    || number(spline, 72) !== nudos.length || nudos.some((v, i) => !Number.isFinite(v) || (i > 0 && v < nudos[i - 1]))
    || !(nudos[n] > nudos[grado])) return [];
  return puntosSpline(spline);
}

function cajaPolilinea(e: EntidadDxf): Caja | null {
  const vs = vertices(e);
  if (vs.length < 2 || Number(value(e, 90)) !== vs.length || vs.some(p => ![p.x, p.y, p.bulge].every(Number.isFinite))) return null;
  const tramos: Pieza[] = [];
  let margen = 0;
  const n = (Number(value(e, 70)) & 1) ? vs.length : vs.length - 1;
  for (let i = 0; i < n; i++) {
    const a = vs[i], b = vs[(i + 1) % vs.length], base = { capa: '', id: '' };
    if (a.x === b.x && a.y === b.y) continue;
    const tramo = tramoPolilinea(a, b, a.bulge);
    if (tramo.tipo === 'linea') margen = Math.max(margen, Math.hypot(b.x - a.x, b.y - a.y) * Math.abs(a.bulge) / 2);
    tramos.push(tramo.tipo === 'arco' ? { ...tramo, ...base, circulo: false } : { ...tramo, ...base });
  }
  const caja = cajaDe(tramos);
  if (!caja) return null;
  const ancho = margen + e.pairs.reduce((max, [c, v]) => [40, 41, 43].includes(c) ? Math.max(max, Math.abs(Number(v))) : max, 0);
  return { x0: caja.x0 - ancho, x1: caja.x1 + ancho, y0: caja.y0 - ancho, y1: caja.y1 + ancho };
}

/**
 * Puntos de una flecha con texto (MULTILEADER): base, texto, plano y vértices de las flechas, solo dentro de
 * CONTEXT_DATA (los 10/20 de después son la escala del bloque). El texto se agranda con su largo por su altura,
 * que es más de lo que ocupa (AR2605727: «CORREAS» fuera del marco bloqueaba el corte).
 */
function puntosFlecha(e: EntidadDxf): P[] {
  const ps: P[] = [];
  let dentro = false, nivel = 0, altura = 0, texto = '', margenFlecha = 0, ancho = 0, alto = 0;
  const pendientes = new Map<number, string>();
  for (const [c, v] of e.pairs) {
    if (!dentro) { if (c === 300 && v.trim() === 'CONTEXT_DATA{') dentro = true; continue; }
    if ([302, 304].includes(c) && v.trim().endsWith('{')) { nivel++; continue; }
    if ([301, 303, 305].includes(c) && v.trim() === '}') { if (nivel-- === 0) break; continue; }
    if (nivel === 0 && [173, 296, 341].includes(c) && v !== '0') return [];
    if (c === 41 && nivel === 0) altura = Math.abs(Number(v));
    else if (nivel === 0 && c === 43) ancho = Math.abs(Number(v));
    else if (nivel === 0 && c === 44) alto = Math.abs(Number(v));
    else if ((nivel === 0 && [140, 145].includes(c)) || (nivel === 1 && c === 40)) {
      margenFlecha += Math.abs(Number(v));
    } else if (c === 304 && nivel === 0) {
      if (/[{}\\%]/.test(v) && (!ancho || !alto)) return [];
      texto = v;
    }
    else if ([10, 12, 110].includes(c)) pendientes.set(c, v);
    else if ([20, 22, 120].includes(c) && pendientes.has(c - 10)) {
      const p = { x: Number(pendientes.get(c - 10)), y: Number(v) };
      pendientes.delete(c - 10);
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error('Coordenadas inválidas');
      const margen = c === 22 && nivel === 0 ? Math.hypot(ancho, alto) + 3 * texto.length * altura : 0;
      if (!Number.isFinite(margen)) throw new Error('Altura inválida');
      ps.push(...rectangulo(p, margen));
    }
  }
  if (!dentro || nivel >= 0 || pendientes.size || !Number.isFinite(margenFlecha)) throw new Error('Flecha sin datos completos');
  const caja = cajaPuntos(ps);
  return caja ? esquinas({ x0: caja.x0 - margenFlecha, x1: caja.x1 + margenFlecha,
    y0: caja.y0 - margenFlecha, y1: caja.y1 + margenFlecha }) : [];
}

/**
 * Lleva a planta (XY) un punto del plano propio de la entidad (OCS, eje arbitrario de AutoCAD). Con la normal
 * hacia abajo solo cambia el signo de x; con la entidad de pie (AR2605979: textos de la vista 3D con normal −X)
 * da dónde cae su canto en planta.
 */
function aPlanta(e: EntidadDxf, z: number): (p: P) => P {
  if (!Number.isFinite(z)) throw new Error('Elevación inválida');
  const [nx, ny, nz] = normal(e);
  const casiZ = Math.abs(nx) < 1 / 64 && Math.abs(ny) < 1 / 64;
  let ax = casiZ ? [nz, 0, -nx] : [-ny, nx, 0];
  const la = Math.hypot(ax[0], ax[1], ax[2]);
  ax = ax.map(v => v / la);
  const ay = [ny * ax[2] - nz * ax[1], nz * ax[0] - nx * ax[2], nx * ax[1] - ny * ax[0]];
  return p => ({ x: p.x * ax[0] + p.y * ay[0] + z * nx, y: p.x * ax[1] + p.y * ay[1] + z * ny });
}

function plantaConEspesor(e: EntidadDxf, ps: P[], z: number): P[] {
  const espesor = number(e, 39);
  return espesor ? [...ps.map(aPlanta(e, z)), ...ps.map(aPlanta(e, z + espesor))] : ps.map(aPlanta(e, z));
}

function extremosConEspesor(e: EntidadDxf, ps: P[]): P[] {
  const espesor = number(e, 39);
  if (!espesor) return ps;
  const [nx, ny] = normal(e);
  return [...ps, ...ps.map(p => ({ x: p.x + nx * espesor, y: p.y + ny * espesor }))];
}

function puntosCara(e: EntidadDxf): P[] {
  const ps: P[] = [];
  for (const c of [10, 11, 12, 13]) {
    const p = punto(e, c);
    if (!p) return [];
    ps.push(...(e.type === '3DFACE' ? [p] : plantaConEspesor(e, [p], number(e, c + 20))));
  }
  return ps;
}

function puntosHatch(e: EntidadDxf): P[] {
  const inicio = e.pairs.findIndex(([c]) => c === 91);
  const fin = e.pairs.findIndex(([c], i) => i > inicio && c === 75);
  if (inicio < 0 || fin < 0) return [];
  const datos = e.pairs.slice(inicio + 1, fin);
  const bucles = datos.flatMap(([c], i) => c === 92 ? [i] : []);
  if (bucles[0] !== 0 || bucles.length !== number(e, 91)) return [];
  const ps: P[] = [];
  for (const [i, desde] of bucles.entries()) {
    const pares = datos.slice(desde, bucles[i + 1]);
    const bucle = { ...e, pairs: pares };
    if (!(number(bucle, 92) & 2) || number(bucle, 73) !== 1) return [];
    const nv = number(bucle, 93);
    if (puntos(bucle, 10, 20).length !== nv || nv < 2) return [];
    const caja = cajaPolilinea({ ...e, pairs: [[70, '1'], [90, String(nv)], ...pares.filter(([c]) => [10, 20, 42].includes(c))] });
    if (!caja) return [];
    ps.push(...esquinas(caja));
  }
  return ps.map(aPlanta(e, number(e, 30)));
}

function estiloTexto(e: EntidadDxf, estilos: Record<string, Record<number, string>>) {
  const buscado = value(e, 7, 'Standard').toUpperCase();
  return estilos[buscado] ?? Object.entries(estilos).find(([nombre]) => nombre.toUpperCase() === buscado)?.[1];
}

function puntosTexto(e: EntidadDxf, estilos: Record<string, Record<number, string>>): P[] {
  const altura = number(e, 40);
  const estilo = estiloTexto(e, estilos);
  // Los atributos multilínea y las fuentes personalizadas pueden exceder esta estimación de Arial.
  const fuente = estilo?.[3];
  if (!(altura > 0) || !e.pairs.some(([c]) => c === 1) || values(e, 100).includes('AcDbMText')
    || (fuente && !/^arial(?:bd|bi|i)?\.ttf$/i.test(fuente)) || estilo?.[4]) return [];
  const texto = value(e, 1);
  if (/[\\%]/.test(texto)) return [];
  const ancho = Math.max(1, Math.abs(number(e, 41, 1))) * Math.max(1, Math.abs(Number(estilo?.[41] ?? 1)), e.trackingCad ?? 1);
  const oblicua = Math.max(Math.abs(number(e, 51)), Math.abs(Number(estilo?.[50] ?? 0)));
  if (!(oblicua < 85)) return [];
  const margen = 3 * altura * (1 + [...texto].length * ancho + Math.tan(oblicua * Math.PI / 180));
  // El texto ajustado puede ocupar el vano entre ambos puntos; cualquier modo de anclaje cabe en la unión.
  const ancla = anclaTexto(e.pairs);
  const alineado = ancla === 11 || (e.type !== 'TEXT' && number(e, 74) !== 0);
  const p = punto(e, 10), q = punto(e, 11);
  if (!p || (alineado && !q)) return [];
  return (alineado && q ? [[p, 30], [q, 31]] as const : [[p, 30]] as const)
    .flatMap(([a, c]) => plantaConEspesor(e, rectangulo(a, margen), number(e, c)));
}

function puntosMtext(e: EntidadDxf, estilos: Record<string, Record<number, string>>): P[] {
  const p = punto(e, 10), altura = number(e, 40);
  if (!p || altura <= 0 || number(e, 75) || number(e, 76)) return [];
  let ancho = number(e, 42), alto = number(e, 43);
  const anchoRef = number(e, 41);
  if (ancho <= 0 || alto <= 0) {
    // Los bloques de cotas pueden guardar Arial sin tamaño calculado. Solo se estima texto simple.
    const estilo = estiloTexto(e, estilos);
    const texto = value(e, 1);
    if (!/^arial\.ttf$/i.test(estilo?.[3] ?? '') || estilo?.[4] || values(e, 3).length
      || !/^[ -~]+$/.test(texto) || /[{}\\%]/.test(texto) || number(e, 72, 1) !== 1) return [];
    ancho = 3 * altura * texto.length * Math.max(1, Math.abs(Number(estilo?.[41] ?? 1)));
    alto = anchoRef > 0 ? 3 * altura * texto.length * Math.max(1, number(e, 44, 1)) : 3 * altura;
  }
  // La diagonal cubre cualquier giro y anclaje. Añade margen para los trazos y el fondo.
  const fondo = Math.max(1, number(e, 45, 1.5));
  const radio = Math.hypot(Math.max(ancho, anchoRef), alto) + 2 * fondo * altura;
  return rectangulo(p, radio);
}

function puntosCota(e: EntidadDxf, bloques: EntidadDxf[], estilos: Record<string, Record<number, string>>): P[] {
  const nombre = value(e, 2);
  if (!nombre || number(e, 210) || number(e, 220) || number(e, 230, 1) !== 1) return [];
  const inicio = bloques.findIndex(b => b.type === 'BLOCK' && value(b, 2) === nombre);
  if (inicio < 0 || [10, 20, 30].some(c => number(bloques[inicio], c))) return [];
  const ps: P[] = [];
  // El bloque de una cota contiene lo que se dibuja, incluido el rótulo y las flechas.
  for (let i = inicio + 1; i < bloques.length; i++) {
    const b = bloques[i];
    if (b.type === 'ENDBLK') return ps;
    if (b.type === 'BLOCK') break;
    const caja = cajaDudosa(b, [], estilos);
    if (!caja) return [];
    ps.push(...esquinas(caja));
  }
  return [];
}

/** Envolvente conservadora. Si no se puede comprobar, la entidad sigue siendo una duda. */
export function cajaDudosa(e: EntidadDxf, bloques: EntidadDxf[] = [], estilos: Record<string, Record<number, string>> = {}): Caja | null {
  try {
    let ps: P[];
    if (e.type === 'SPLINE') {
      ps = puntosSpline(e);
    } else if (e.type === 'HELIX') {
      ps = puntosHelice(e);
    } else if (e.type === 'ELLIPSE') {
      ps = puntosElipse(e);
    } else if (e.type === 'IMAGE' || e.type === 'WIPEOUT'
      || (['PDFREFERENCE', 'PDFUNDERLAY', 'DGNUNDERLAY', 'DWFUNDERLAY', 'UNDERLAY'].includes(e.type)
        && values(e, 100).includes('AcDbRasterImage'))) {
      ps = puntosImagen(e);
    } else if (['SOLID', 'TRACE', '3DFACE'].includes(e.type)) {
      ps = puntosCara(e);
    } else if (e.type === 'HATCH') {
      ps = puntosHatch(e);
    } else if (e.type === 'VIEWPORT') {
      const p = punto(e, 10), ancho = number(e, 40), alto = number(e, 41);
      if (!p || ancho <= 0 || alto <= 0 || value(e, 340) || (number(e, 90) & 65536)) return null;
      ps = rectangulo(p, ancho / 2, alto / 2);
    } else if (e.type === 'LWPOLYLINE') {
      const c = cajaPolilinea(e);
      if (!c) return null;
      ps = plantaConEspesor(e, esquinas(c), number(e, 38));
    } else if (e.type === 'TEXT' || e.type === 'ATTDEF' || e.type === 'ATTRIB') {
      ps = puntosTexto(e, estilos);
    } else if (e.type === 'MTEXT') {
      ps = puntosMtext(e, estilos);
    } else if (e.type === 'DIMENSION' || e.type === 'ARC_DIMENSION') {
      ps = puntosCota(e, bloques, estilos);
    } else if (e.type === 'MULTILEADER' && !number(e, 210) && !number(e, 220)) {
      ps = puntosFlecha(e);
    } else if (e.type === 'POLYLINE3D') {
      // Sus vértices ya están en coordenadas del dibujo: en planta basta con x e y.
      ps = puntos(e, 10, 20);
      if (ps.length < 2 || number(e, 90, ps.length) !== ps.length) return null;
    } else if (e.type === 'OLE2FRAME') {
      // Objeto OLE (tabla o imagen pegada): sus dos esquinas opuestas van en 10/20 y 11/21 (AR2604875).
      const a = punto(e, 10), b = punto(e, 11);
      if (!a || !b) return null;
      ps = [a, b, { x: a.x, y: b.y }, { x: b.x, y: a.y }];
    } else if (e.type === 'LINE' || e.type === 'POINT') {
      const a = punto(e, 10), b = e.type === 'POINT' ? a : punto(e, 11);
      if (!a || !b) return null;
      ps = extremosConEspesor(e, [a, b]);
    } else if (['CIRCLE', 'ARC'].includes(e.type)) {
      const c = punto(e, 10), r = number(e, 40);
      if (!c || !(r > 0)) return null;
      ps = plantaConEspesor(e, rectangulo(c, r), number(e, 30));
    } else {
      return null;
    }
    return cajaPuntos(ps, e.transformacion);
  } catch {
    return null;
  }
}


/** Caja holgada de los TEXT que salen de un MTEXT: desde el ancla, a lo largo del giro, una altura
 * por letra y una de margen. Sirve para saber si un texto que no se puede dibujar queda fuera del
 * marco; si no se puede medir, sigue siendo una duda. */
export function cajaTextos(textos: EntidadDxf[]): Caja | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  try {
    for (const t of textos) {
      const ancla = anclaTexto(t.pairs);
      const [p] = puntos(t, ancla, ancla + 10);
      const h = Math.abs(Number(value(t, 40))), ancho = Math.max(1, Math.abs(Number(value(t, 41, '1'))), Number(t.trackingCad ?? 1));
      const largo = h * ([...value(t, 1)].length * ancho + 1);
      if (!p || !(largo > 0) || !Number.isFinite(largo)) return null;
      const giro = Number(value(t, 50, '0')) * Math.PI / 180, c = Math.cos(giro), s = Math.sin(giro);
      const signoX = Number(value(t, 230, '1')) < 0 ? -1 : 1;
      // Con ancla alineada (72/73) el texto puede correr hacia los dos lados.
      const desde = ancla === 11 ? -largo : -h;
      for (const [u, v] of [[desde, -h], [largo, -h], [desde, 2 * h], [largo, 2 * h]]) {
        const q = { x: signoX * (p.x + u * c - v * s), y: p.y + u * s + v * c };
        const z = t.transformacion ? aplicar(t.transformacion, q) : q;
        x0 = Math.min(x0, z.x); x1 = Math.max(x1, z.x);
        y0 = Math.min(y0, z.y); y1 = Math.max(y1, z.y);
      }
    }
  } catch {
    return null;
  }
  return [x0, y0, x1, y1].every(Number.isFinite) ? { x0, y0, x1, y1 } : null;
}
