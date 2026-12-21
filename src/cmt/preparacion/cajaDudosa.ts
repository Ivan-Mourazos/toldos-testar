import { value, values } from '../dxf.ts';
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

function cajaPolilinea(e: EntidadDxf): Caja | null {
  const vs = vertices(e);
  if (vs.length < 2 || Number(value(e, 90)) !== vs.length || vs.some(p => ![p.x, p.y, p.bulge].every(Number.isFinite))) return null;
  const tramos: Pieza[] = [];
  const n = (Number(value(e, 70)) & 1) ? vs.length : vs.length - 1;
  for (let i = 0; i < n; i++) {
    const a = vs[i], b = vs[(i + 1) % vs.length], base = { capa: '', id: '' };
    if (a.x === b.x && a.y === b.y) continue;
    const tramo = tramoPolilinea(a, b, a.bulge);
    tramos.push(tramo.tipo === 'arco' ? { ...tramo, ...base, circulo: false } : { ...tramo, ...base });
  }
  const caja = cajaDe(tramos);
  if (!caja) return null;
  const ancho = e.pairs.reduce((max, [c, v]) => [40, 41, 43].includes(c) ? Math.max(max, Math.abs(Number(v))) : max, 0);
  return { x0: caja.x0 - ancho, x1: caja.x1 + ancho, y0: caja.y0 - ancho, y1: caja.y1 + ancho };
}

/**
 * Puntos de una flecha con texto (MULTILEADER): base, texto, plano y vértices de las flechas, solo dentro de
 * CONTEXT_DATA (los 10/20 de después son la escala del bloque). El texto se agranda con su largo por su altura,
 * que es más de lo que ocupa (AR2605727: «CORREAS» fuera del marco bloqueaba el corte).
 */
function puntosFlecha(e: EntidadDxf): P[] {
  const ps: P[] = [];
  let dentro = false, nivel = 0, altura = 0, texto = '';
  const pendientes = new Map<number, string>();
  for (const [c, v] of e.pairs) {
    if (!dentro) { if (c === 300 && v.trim() === 'CONTEXT_DATA{') dentro = true; continue; }
    if ([302, 304].includes(c) && v.trim().endsWith('{')) { nivel++; continue; }
    if ([301, 303, 305].includes(c) && v.trim() === '}') { if (nivel-- === 0) break; continue; }
    if (c === 41 && nivel === 0) altura = Math.abs(Number(v));
    else if (c === 304) texto = v;
    else if ([10, 12, 110].includes(c)) pendientes.set(c, v);
    else if ([20, 22, 120].includes(c) && pendientes.has(c - 10)) {
      const p = { x: Number(pendientes.get(c - 10)), y: Number(v) };
      pendientes.delete(c - 10);
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error('Coordenadas inválidas');
      const margen = c === 22 ? texto.length * altura : 0;
      if (!Number.isFinite(margen)) throw new Error('Altura inválida');
      ps.push({ x: p.x - margen, y: p.y - margen }, { x: p.x + margen, y: p.y + margen });
    }
  }
  if (!dentro || nivel >= 0) throw new Error('Flecha sin datos completos');
  return ps;
}

/**
 * Lleva a planta (XY) un punto del plano propio de la entidad (OCS, eje arbitrario de AutoCAD). Con la normal
 * hacia abajo solo cambia el signo de x; con la entidad de pie (AR2605979: textos de la vista 3D con normal −X)
 * da dónde cae su canto en planta.
 */
function aPlanta(e: EntidadDxf, z: number): (p: P) => P {
  const n = [Number(value(e, 210, '0')), Number(value(e, 220, '0')), Number(value(e, 230, '1'))];
  const largo = Math.hypot(n[0], n[1], n[2]);
  if (!(largo > 0) || !n.every(Number.isFinite) || !Number.isFinite(z)) throw new Error('Normal inválida');
  const [nx, ny, nz] = n.map(v => v / largo);
  const casiZ = Math.abs(nx) < 1 / 64 && Math.abs(ny) < 1 / 64;
  let ax = casiZ ? [nz, 0, -nx] : [-ny, nx, 0];
  const la = Math.hypot(ax[0], ax[1], ax[2]);
  ax = ax.map(v => v / la);
  const ay = [ny * ax[2] - nz * ax[1], nz * ax[0] - nx * ax[2], nx * ax[1] - ny * ax[0]];
  return p => ({ x: p.x * ax[0] + p.y * ay[0] + z * nx, y: p.x * ax[1] + p.y * ay[1] + z * ny });
}

/** Envolvente conservadora. Si no se puede comprobar, la entidad sigue siendo una duda. */
export function cajaDudosa(e: EntidadDxf): Caja | null {
  try {
    const plana = !Number(value(e, 210, '0')) && !Number(value(e, 220, '0'));
    const centro = puntos(e, 10, 20);
    const m = e.transformacion;
    // Caja en el plano propio de la entidad (OCS) y su altura, que luego se lleva a planta.
    let ocs: { ps: P[]; z: number } | null = null;
    let ps: P[];
    if (e.type === 'SPLINE') {
      if (values(e, 41).some(v => !(Number(v) > 0)) || centro.length < 2) return null;
      ps = [...centro, ...puntos(e, 11, 21)];
    } else if (e.type === 'ELLIPSE' && plana) {
      const [a] = centro, [b] = puntos(e, 11, 21);
      const ratio = Number(value(e, 40));
      if (!a || !b || !(ratio > 0 && ratio <= 1)) return null;
      const dx = Math.hypot(b.x, b.y * ratio), dy = Math.hypot(b.y, b.x * ratio);
      ps = [{ x: a.x - dx, y: a.y - dy }, { x: a.x + dx, y: a.y + dy }];
    } else if (e.type === 'LWPOLYLINE') {
      const c = cajaPolilinea(e);
      if (!c) return null;
      ocs = { ps: [{ x: c.x0, y: c.y0 }, { x: c.x1, y: c.y1 }], z: Number(value(e, 38, '0')) };
      ps = [];
    } else if (e.type === 'TEXT') {
      const ancla = anclaTexto(e.pairs);
      const [p] = puntos(e, ancla, ancla + 10);
      if (!p) return null;
      ocs = { ps: [p], z: Number(value(e, ancla + 20, '0')) };
      ps = [];
    } else if (e.type === 'MULTILEADER' && plana) {
      ps = puntosFlecha(e);
      if (!ps.length) return null;
    } else if (e.type === 'POLYLINE3D') {
      // Sus vértices ya están en coordenadas del dibujo: en planta basta con x e y.
      ps = centro;
      if (ps.length < 2) return null;
    } else if (e.type === 'OLE2FRAME') {
      // Objeto OLE (tabla o imagen pegada): sus dos esquinas opuestas van en 10/20 y 11/21 (AR2604875).
      ps = [...centro, ...puntos(e, 11, 21)];
      if (centro.length !== 1 || ps.length !== 2) return null;
    } else if (e.type === 'LINE') {
      ps = [...centro, ...puntos(e, 11, 21)];
      if (centro.length !== 1 || ps.length !== 2) return null;
    } else if (['CIRCLE', 'ARC'].includes(e.type)) {
      const [c] = centro, r = Number(value(e, 40));
      if (!c || !(r > 0)) return null;
      ocs = { ps: [{ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r }], z: Number(value(e, 30, '0')) };
      ps = [];
    } else {
      return null;
    }
    // Las esquinas cruzadas conservan la caja cuando el bloque lleva giro o la entidad no está en planta.
    const esquinas = (lista: P[]) => {
      if (lista.length !== 2) return lista;
      const [a, b] = lista;
      return [a, b, { x: a.x, y: b.y }, { x: b.x, y: a.y }];
    };
    if (ocs) ps = esquinas(ocs.ps).map(aPlanta(e, ocs.z));
    else if (e.type !== 'LINE' && e.type !== 'SPLINE') ps = esquinas(ps);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of ps) {
      const q = m ? aplicar(m, p) : p;
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x);
      y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    return [x0, y0, x1, y1].every(Number.isFinite) ? { x0, y0, x1, y1 } : null;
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
