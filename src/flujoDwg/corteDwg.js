import { createHash } from 'node:crypto';
import { sinCurvasRepetidas, sinRectasRepetidas } from './rayasRepetidas.js';
import { anclaEnEspejo, renglonesEnSuSitio } from './textoManual.js';

// Flujo del DWG (plan del 24/10/2026, fases 2 y 3): lo que hay dentro del recuadro CORTE del plano es el corte, aunque
// el autor lo haya tocado en ZWCAD. Se lee el DXF del plano (el DWG pasado por ODA), se busca el recuadro por su
// texto «CORTE» en la capa RECUADROS y se sacan las entidades del modelo que caen dentro, sin cotas ni el recuadro.
// La huella resume ese corte sin depender del orden ni del sentido de las líneas, de que una polilínea se haya partido
// en líneas sueltas ni de dónde esté el corte: cambia si cambia una pieza, una raya o un texto.

/** Capas que corta, marca o taladra la máquina: si alguna entidad suya queda fuera de los recuadros, se avisa. */
export const CAPAS_MAQUINA = ['DISCO1', 'DISCO2', 'CUTTER', 'ROTULADOR', 'taladro'];
/** Capas que van a la máquina: las de la máquina y los textos. Nada más (ni cotas, ni recuadros, ni referencias). */
export const CAPAS_DXF_CORTE = [...CAPAS_MAQUINA, 'texto'];
const CAPAS_FUERA_DEL_CORTE = new Set(['RECUADROS', 'cotas', 'vent-pre-noimpr', 'Defpoints']);
// En el CAD «disco1» y «DISCO1» son la misma capa.
const NOMBRE_CAPA = new Map([...CAPAS_DXF_CORTE, ...CAPAS_FUERA_DEL_CORTE].map((c) => [c.toLowerCase(), c]));
const PRECISION = 1e4;   // el modelo va en metros: 0,1 mm
const r = (v) => Math.round(v * PRECISION) / PRECISION || 0;

function paresDxf(dxf) {
  const lineas = String(dxf).replace(/\r\n?/g, '\n').split('\n');
  const pares = [];
  for (let i = 0; i + 1 < lineas.length; i += 2) pares.push([Number(lineas[i].trim()), lineas[i + 1]]);
  return pares;
}
function registros(pares, seccion) {
  const inicio = pares.findIndex(([c, v], i) => c === 2 && v.trim() === seccion && pares[i - 1]?.[1].trim() === 'SECTION');
  if (inicio < 0) return [];
  const salida = [];
  for (const [c, v] of pares.slice(inicio + 1)) {
    if (c === 0) {
      if (v.trim() === 'ENDSEC') break;
      salida.push({ tipo: v.trim(), pares: [] });
    } else salida.at(-1)?.pares.push([c, v]);
  }
  return salida;
}

/** Las entidades del modelo (sin las del papel, 67 = 1), con los bloques insertados ya explotados en sus líneas. */
export function entidadesModelo(dxf) {
  const pares = paresDxf(dxf);
  const bloques = new Map();
  let actual = null;
  for (const r of registros(pares, 'BLOCKS')) {
    if (r.tipo === 'BLOCK') { actual = { base: [numero(r, 10), numero(r, 20)], entidades: [] }; bloques.set(valor(r, 2)?.trim(), actual); }
    else if (r.tipo === 'ENDBLK') actual = null;
    else actual?.entidades.push(r);
  }
  const salida = [];
  for (const r of registros(pares, 'ENTITIES')) {
    if (valor(r, 67)?.trim() === '1') continue;
    const e = interpretar(r);
    if (!e) continue;
    const bloque = e.insercion && !e.insercion.nombre.startsWith('*') ? bloques.get(e.insercion.nombre) : null;
    if (bloque) salida.push(...explotar(e, bloque, bloques));
    else salida.push(e);
  }
  return salida;
}

/** Un bloque insertado, en las líneas, arcos y textos de su definición, movidos, girados y escalados como la inserción. */
function explotar(insercion, bloque, bloques, profundidad = 0) {
  const { x, y, giro, sx } = insercion.insercion, sy = insercion.insercion.sy ?? sx;
  const a = giro * Math.PI / 180, [c, s] = [Math.cos(a), Math.sin(a)];
  const P = ([px, py]) => { const u = (px - bloque.base[0]) * sx, v = (py - bloque.base[1]) * sy; return [x + u * c - v * s, y + u * s + v * c]; };
  const salida = [];
  for (const r of bloque.entidades) {
    const e = interpretar(r);
    if (!e) continue;
    // Lo dibujado en la capa 0 toma la de la inserción, como en el CAD.
    const capa = e.capa === '0' ? insercion.capa : e.capa;
    if (e.insercion) {
      const interior = bloques.get(e.insercion.nombre);
      if (interior && profundidad < 5) {
        const [ix, iy] = P([e.insercion.x, e.insercion.y]);
        salida.push(...explotar({ capa, insercion: { ...e.insercion, x: ix, y: iy, giro: giro + (sx * sy < 0 ? -1 : 1) * e.insercion.giro, sx: e.insercion.sx * sx, sy: (e.insercion.sy ?? e.insercion.sx) * sy } }, interior, bloques, profundidad + 1));
      } else salida.push({ ...e, capa, puntos: e.puntos.map(P) });
      continue;
    }
    const espejo = sx * sy < 0;
    const arcos = (e.arcos ?? []).map((q) => {
      // El arco por sus extremos y su centro, que siguen bien aunque haya espejo.
      const [cx, cy] = P([q.x, q.y]), [p1, p2] = puntosArco(q).map(P);
      let [desde, hasta] = [Math.atan2(p1[1] - cy, p1[0] - cx), Math.atan2(p2[1] - cy, p2[0] - cx)].map((g) => g * 180 / Math.PI);
      if (espejo) [desde, hasta] = [hasta, desde];
      return { x: cx, y: cy, r: q.r * Math.abs(sx), desde, hasta };
    });
    salida.push({ ...e, capa, segmentos: e.segmentos?.map((sg) => sg.map(P)), arcos, puntos: e.puntos.map(P),
      circulos: e.circulos?.map((q) => { const [cx, cy] = P([q.x, q.y]); return { x: cx, y: cy, r: q.r * Math.abs(sx) }; }),
      texto: e.texto && { ...e.texto, ...Object.fromEntries(['x', 'y'].map((k, i) => [k, P([e.texto.x, e.texto.y])[i]])), h: e.texto.h * Math.abs(sy), giro: e.texto.giro + giro },
      puesto: e.puesto && moverPuesto(e.puesto, P, { giro, sx, sy }) });
  }
  return salida;
}
/** El sitio de un texto de un bloque, con la inserción. En espejo se lee del derecho, ocupando el mismo sitio. */
function moverPuesto(t, P, { giro, sx, sy }) {
  const [x, y] = P([t.x, t.y]), escala = Math.abs(sy), espejo = sx * sy < 0;
  const angulo = espejo ? giro - t.giro + (sx < 0 ? 0 : 180) : t.giro + giro + (sx < 0 ? 180 : 0);
  return { ...t, x, y, h: t.h * escala, ancho: t.ancho * Math.abs(sx), giro: angulo, ...(espejo ? { ancla: anclaEnEspejo(t.ancla) } : {}) };
}
const valor = (e, codigo) => e.pares.find(([c]) => c === codigo)?.[1];
const numero = (e, codigo, porDefecto = 0) => {
  const v = valor(e, codigo);
  return v === undefined ? porDefecto : Number(v);
};

const EN_SU_PLANO = new Set(['ARC', 'CIRCLE', 'LWPOLYLINE', 'TEXT', 'INSERT']);

/** Cada entidad, con su capa, sus piezas geométricas y los puntos que la sitúan. */
function interpretar(e) {
  const nombre = valor(e, 8)?.trim() ?? '0', capa = NOMBRE_CAPA.get(nombre.toLowerCase()) ?? nombre;
  const base = { tipo: e.tipo, capa };
  // Estos objetos guardan sus puntos en su propio plano. Con la normal hacia abajo están vistos por detrás (los deja así algún
  // comando de simetría o de giro en 3D): la x va al revés. Inclinados en el espacio no se saben cortar.
  let detras = false;
  if (EN_SU_PLANO.has(e.tipo)) {
    const normal = [numero(e, 210), numero(e, 220), numero(e, 230, 1)];
    if (Math.hypot(normal[0], normal[1]) > 1e-6 * Math.abs(normal[2])) return { ...base, otro: true, puntos: [[numero(e, 10), numero(e, 20)]] };
    detras = normal[2] < 0;
  }
  const lado = detras ? -1 : 1;
  switch (e.tipo) {
    case 'LINE': {
      const p = [numero(e, 10), numero(e, 20)], q = [numero(e, 11), numero(e, 21)];
      return { ...base, segmentos: [[p, q]], puntos: [p, q] };
    }
    case 'LWPOLYLINE': {
      const xs = e.pares.filter(([c]) => c === 10).map(([, v]) => lado * Number(v));
      const ys = e.pares.filter(([c]) => c === 20).map(([, v]) => Number(v));
      // Los abombamientos (42) van detrás de su vértice.
      const bulges = [];
      let vertice = -1;
      for (const [c, v] of e.pares) {
        if (c === 10) vertice += 1;
        if (c === 42 && vertice >= 0) bulges[vertice] = lado * Number(v);
      }
      const puntos = xs.map((x, i) => [x, ys[i]]);
      const cerrada = (numero(e, 70) & 1) === 1;
      const segmentos = [], arcos = [];
      const tramos = cerrada ? puntos.length : puntos.length - 1;
      for (let i = 0; i < tramos; i++) {
        const p = puntos[i], q = puntos[(i + 1) % puntos.length], b = bulges[i] ?? 0;
        if (Math.abs(b) < 1e-9) segmentos.push([p, q]);
        else arcos.push(arcoDesdeBulge(p, q, b));
      }
      return { ...base, segmentos, arcos, puntos };
    }
    case 'ARC': {
      const [desde, hasta] = detras ? [180 - numero(e, 51), 180 - numero(e, 50)] : [numero(e, 50), numero(e, 51)];
      const a = { x: lado * numero(e, 10), y: numero(e, 20), r: numero(e, 40), desde, hasta };
      return { ...base, arcos: [a], puntos: puntosArco(a) };
    }
    case 'CIRCLE': {
      const c = { x: lado * numero(e, 10), y: numero(e, 20), r: numero(e, 40) };
      return { ...base, circulos: [c], puntos: [[c.x - c.r, c.y - c.r], [c.x + c.r, c.y + c.r]] };
    }
    case 'MTEXT':
    case 'TEXT': {
      // Sin los códigos de formato del MTEXT: letras codificadas (\U+00C9), saltos de línea (\P) y llaves.
      const escrito = e.pares.filter(([c]) => c === 3 || c === 1).map(([, v]) => v).join('')
        .replace(/\\U\+([0-9A-F]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
      const sinFormato = (t) => t.replace(/\\[A-Za-z][^;\\{}]*;/g, '').replace(/[{}]/g, '');
      const texto = sinFormato(escrito.replace(/\\P/g, ' '));
      // El MTEXT va anclado por su punto (71 = 5, centro) con la dirección en 11/21; el TEXT centrado, en 11/21.
      const centrado = e.tipo === 'MTEXT' ? numero(e, 71, 1) === 5 : numero(e, 72) === 1;
      const p = e.tipo === 'TEXT' && centrado ? [lado * numero(e, 11), numero(e, 21)] : [lado * numero(e, 10), numero(e, 20)];
      const giro = r(lado * (e.tipo === 'TEXT' ? numero(e, 50)
        : valor(e, 11) === undefined ? numero(e, 50) : Math.atan2(numero(e, 21), numero(e, 11, 1)) * 180 / Math.PI)) || 0;
      // `texto` es lo que cuenta para la huella; `puesto`, dónde se ve de verdad, para mandarlo a la máquina (textoManual.js).
      // Un TEXT que no está centrado por su punto medio trae en 10/20 el principio de su línea base, ya calculado por el CAD.
      const porMedio = centrado && (e.tipo === 'MTEXT' || numero(e, 73) === 2);
      const [x, y] = e.tipo === 'MTEXT' || porMedio ? p : [lado * numero(e, 10), numero(e, 20)];
      const ancla = e.tipo === 'MTEXT' ? numero(e, 71, 1) || 1 : porMedio ? 5 : 7;
      const puesto = { x, y, h: numero(e, 40), giro, ancla: detras ? anclaEnEspejo(ancla) : ancla,
        renglones: e.tipo === 'MTEXT' ? escrito.split('\\P').map((t) => sinFormato(t).trim()) : [texto.trim()],
        ancho: e.tipo === 'MTEXT' ? numero(e, 41) : 0, interlineado: numero(e, 44, 1) || 1, exacto: numero(e, 73, 1) === 2 };
      return { ...base, texto: { valor: texto.trim(), x: p[0], y: p[1], h: numero(e, 40), giro, centrado }, puesto, puntos: [p] };
    }
    case 'INSERT': {
      const p = [lado * numero(e, 10), numero(e, 20)];
      return { ...base, insercion: { nombre: valor(e, 2)?.trim() ?? '', x: p[0], y: p[1], giro: lado * numero(e, 50), sx: lado * numero(e, 41, 1), sy: numero(e, 42, 1) }, puntos: [p] };
    }
    case 'DIMENSION':
      return { ...base, cota: true, puntos: [[numero(e, 13), numero(e, 23)], [numero(e, 14), numero(e, 24)]] };
    default: {
      // Lo que no se sabe leer se sitúa por sus puntos 10/20 y entra en la huella por su tipo y su sitio.
      const xs = e.pares.filter(([c]) => c === 10).map(([, v]) => Number(v));
      const ys = e.pares.filter(([c]) => c === 20).map(([, v]) => Number(v));
      const puntos = xs.map((x, i) => [x, ys[i] ?? 0]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
      return puntos.length ? { ...base, otro: true, puntos } : null;
    }
  }
}

function arcoDesdeBulge([x1, y1], [x2, y2], b) {
  const ang = 4 * Math.atan(b), d = Math.hypot(x2 - x1, y2 - y1), radio = d / (2 * Math.sin(ang / 2));
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2], h = Math.sqrt(Math.max(0, radio * radio - (d / 2) ** 2));
  const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d], signo = (b > 0) === (Math.abs(ang) < Math.PI) ? 1 : -1;
  const [cx, cy] = [mx - signo * uy * h, my + signo * ux * h];
  let desde = Math.atan2(y1 - cy, x1 - cx) * 180 / Math.PI, hasta = Math.atan2(y2 - cy, x2 - cx) * 180 / Math.PI;
  if (b < 0) [desde, hasta] = [hasta, desde];
  return { x: cx, y: cy, r: Math.abs(radio), desde, hasta };
}
const puntosArco = (a) => [a.desde, a.hasta].map((g) => [a.x + a.r * Math.cos(g * Math.PI / 180), a.y + a.r * Math.sin(g * Math.PI / 180)]);

/** Los recuadros del plano: el polígono de la capa RECUADROS con su nombre («DIBUJO», «CORTE») encima. */
export function recuadros(entidades) {
  const marcos = entidades.filter((e) => e.capa === 'RECUADROS' && e.tipo === 'LWPOLYLINE').map((e) => caja(e.puntos));
  const nombres = entidades.filter((e) => e.capa === 'RECUADROS' && e.texto);
  const salida = {};
  for (const n of nombres) {
    // El de encima del nombre: su borde de arriba por debajo del texto y su esquina izquierda en la del texto.
    const candidatos = marcos.filter((m) => m.y1 <= n.texto.y + 1e-6);
    const marco = candidatos.sort((a, b) => (Math.abs(a.x0 - n.texto.x) + (n.texto.y - a.y1)) - (Math.abs(b.x0 - n.texto.x) + (n.texto.y - b.y1)))[0];
    if (marco) salida[n.texto.valor.toUpperCase()] = marco;
  }
  return salida;
}
const caja = (puntos) => ({ x0: Math.min(...puntos.map((p) => p[0])), y0: Math.min(...puntos.map((p) => p[1])),
  x1: Math.max(...puntos.map((p) => p[0])), y1: Math.max(...puntos.map((p) => p[1])) });
const dentro = (e, z) => e.puntos.every(([x, y]) => x >= z.x0 - 1e-6 && x <= z.x1 + 1e-6 && y >= z.y0 - 1e-6 && y <= z.y1 + 1e-6);

/**
 * El corte de un plano: lo que hay dentro del recuadro CORTE, sin el recuadro, sus textos ni las cotas. `fuera` son las
 * entidades de las capas de la máquina que no están en ningún recuadro (el autor las ha sacado): no se manda nada así.
 */
export function corteDelPlano(dxf) {
  const entidades = entidadesModelo(dxf);
  const marcos = recuadros(entidades);
  if (!marcos.CORTE) {
    return { error: 'No se encuentra el recuadro CORTE en el plano: no se puede saber qué es el corte.', avisos: [], entidades: [], fuera: [] };
  }
  const corte = entidades.filter((e) => dentro(e, marcos.CORTE) && !e.cota && !CAPAS_FUERA_DEL_CORTE.has(e.capa));
  const fuera = entidades.filter((e) => CAPAS_MAQUINA.includes(e.capa)
    && !Object.values(marcos).some((z) => dentro(e, z)));
  const error = !corte.some((e) => CAPAS_MAQUINA.includes(e.capa))
    ? 'El recuadro CORTE está vacío: no hay nada que cortar.'
    : fuera.length ? `Hay ${fuera.length} ${fuera.length === 1 ? 'línea' : 'líneas'} de corte o rotulador fuera de los recuadros: mételas en el recuadro CORTE o bórralas.` : null;
  return { error, avisos: avisosCapas(corte), entidades: corte, fuera, recuadro: marcos.CORTE, huella: huellaCorte(corte) };
}

/**
 * La web solo dibuja dentro del CORTE en capas de la máquina: lo que haya en otra (casi siempre la 0) lo ha puesto alguien a
 * mano y no se cortaría. No para el corte, pero se dice (Iván, 28/12/2026).
 */
function avisosCapas(corte) {
  const porCapa = new Map();
  for (const { capa } of corte) if (!CAPAS_DXF_CORTE.includes(capa)) porCapa.set(capa, (porCapa.get(capa) ?? 0) + 1);
  const n = [...porCapa.values()].reduce((a, b) => a + b, 0);
  if (!n) return [];
  return [`En el recuadro CORTE hay ${n} ${n === 1 ? 'objeto que no va' : 'objetos que no van'} a la máquina por su capa: ${
    [...porCapa].map(([capa, veces]) => `«${capa}» (${veces})`).join(', ')}. Si hay que cortarlo o marcarlo, cámbialo de capa en ZWCAD.`];
}

/**
 * Fase 3: el corte del plano, listo para el DXF de corte (src/domain/corteLona/dxfCorte.js): solo las capas del corte, en mm
 * y con la esquina de abajo a la izquierda en el origen. Lo que no se sabe pasar a la máquina (un bloque, un sombreado…) no se
 * manda: se devuelve en `noConvertibles` para avisar.
 */
export function entidadesCorte(entidades) {
  const delCorte = entidades.filter((e) => CAPAS_DXF_CORTE.includes(e.capa));
  const puntos = delCorte.flatMap((e) => e.puntos);
  const salida = { lineas: [], textos: [], arcos: [], circulos: [] };
  if (!puntos.length) return { ...salida, noConvertibles: [] };
  const [ox, oy] = [Math.min(...puntos.map((p) => p[0])), Math.min(...puntos.map((p) => p[1]))];
  const mm = (v, o) => Math.round((v - o) * 1e6) / 1e3;   // metros a mm, al micrómetro
  const noConvertibles = [];
  for (const e of delCorte) {
    if (e.insercion || e.otro) { noConvertibles.push(e); continue; }
    for (const [[x1, y1], [x2, y2]] of e.segmentos ?? []) salida.lineas.push({ capa: e.capa, x1: mm(x1, ox), y1: mm(y1, oy), x2: mm(x2, ox), y2: mm(y2, oy) });
    for (const a of e.arcos ?? []) salida.arcos.push({ capa: e.capa, x: mm(a.x, ox), y: mm(a.y, oy), r: Math.round(a.r * 1e6) / 1e3, desde: a.desde, hasta: a.hasta });
    for (const c of e.circulos ?? []) salida.circulos.push({ capa: e.capa, x: mm(c.x, ox), y: mm(c.y, oy), r: Math.round(c.r * 1e6) / 1e3 });
    if (e.puesto) for (const t of renglonesEnSuSitio(e.puesto)) {
      salida.textos.push({ capa: e.capa, x: mm(t.x, ox), y: mm(t.y, oy), h: Math.round(e.puesto.h * 1e6) / 1e3, valor: t.valor,
        giro: e.puesto.giro, centrado: t.centrado, literal: e.capa === 'ROTULADOR' });
    }
  }
  return { ...salida, lineas: sinRectasRepetidas(salida.lineas), arcos: sinCurvasRepetidas(salida.arcos), circulos: sinCurvasRepetidas(salida.circulos), noConvertibles };
}

/** La huella del corte: piezas y rayas normalizadas, sin orden, sentido ni posición. */
export function huellaCorte(entidades) {
  const puntos = entidades.flatMap((e) => e.puntos);
  if (!puntos.length) return '';
  const [ox, oy] = [Math.min(...puntos.map((p) => p[0])), Math.min(...puntos.map((p) => p[1]))];
  const lineas = [];
  // Los segmentos rectos de cada capa, unidos por recta: da igual que vengan en una polilínea o partidos.
  const rectas = new Map();
  for (const e of entidades) for (const [[x1, y1], [x2, y2]] of e.segmentos ?? []) {
    const largo = Math.hypot(x2 - x1, y2 - y1);
    if (largo < 1 / PRECISION) continue;
    let [ux, uy] = [(x2 - x1) / largo, (y2 - y1) / largo];
    if (ux < -1e-9 || (Math.abs(ux) <= 1e-9 && uy < 0)) [ux, uy] = [-ux, -uy];
    const [px, py] = [x1 - ox, y1 - oy], c = r(px * -uy + py * ux), t1 = px * ux + py * uy, t2 = (x2 - ox) * ux + (y2 - oy) * uy;
    const clave = `${e.capa}|${r(ux)}|${r(uy)}|${c}`;
    rectas.set(clave, [...rectas.get(clave) ?? [], [Math.min(t1, t2), Math.max(t1, t2)]]);
  }
  for (const [clave, tramos] of rectas) {
    tramos.sort((a, b) => a[0] - b[0]);
    let [a, b] = tramos[0];
    for (const [c, d] of tramos.slice(1)) {
      if (c <= b + 1 / PRECISION) b = Math.max(b, d);
      else { lineas.push(`L|${clave}|${r(a)}|${r(b)}`); [a, b] = [c, d]; }
    }
    lineas.push(`L|${clave}|${r(a)}|${r(b)}`);
  }
  for (const e of entidades) {
    for (const a of e.arcos ?? []) lineas.push(`A|${e.capa}|${r(a.x - ox)}|${r(a.y - oy)}|${r(a.r)}|${r(((a.desde % 360) + 360) % 360)}|${r(((a.hasta % 360) + 360) % 360)}`);
    for (const c of e.circulos ?? []) lineas.push(`C|${e.capa}|${r(c.x - ox)}|${r(c.y - oy)}|${r(c.r)}`);
    if (e.texto) lineas.push(`T|${e.capa}|${e.texto.valor}|${r(e.texto.x - ox)}|${r(e.texto.y - oy)}|${r(e.texto.h)}`);
    if (e.insercion) lineas.push(`I|${e.capa}|${e.insercion.nombre}|${r(e.insercion.x - ox)}|${r(e.insercion.y - oy)}|${r(e.insercion.giro)}|${r(e.insercion.sx)}`);
    if (e.otro) lineas.push(`O|${e.capa}|${e.tipo}|${e.puntos.map(([x, y]) => `${r(x - ox)},${r(y - oy)}`).join(';')}`);
  }
  return createHash('sha256').update(lineas.sort().join('\n')).digest('hex');
}
