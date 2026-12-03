import fs from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { leerDxf, limpiarMtext } from '../lib/leer-dxf.mjs';
import { bordes, escalaCotas, leerAcabados, normalizar, redondear } from './lectura.mjs';

const eps = 0.2; // cm, tras comprobar la escala
const igual = (a, b) => Math.abs(a - b) <= eps;
const entre = (n, a, b, margen = eps) => n >= a - margen && n <= b + margen;
const dentro = ([x, y], b, margen = eps) => entre(x, b.x0, b.x1, margen) && entre(y, b.y0, b.y1, margen);
const ancho = b => b.x1 - b.x0;
const alto = b => b.y1 - b.y0;
const lados = b => ({ izquierda: b.x0, derecha: b.x1, abajo: b.y0, arriba: b.y1 });
const caja = (x0, x1, y0, y1) => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1) });
const mismaCaja = (a, b) => ['x0', 'x1', 'y0', 'y1'].every(k => igual(a[k], b[k]));
const sanea = b => ancho(b) >= 20 && alto(b) >= 20 && ancho(b) <= 4000 && alto(b) <= 2000;
const tramo = (e, f) => [e.x1 * f, e.y1 * f, e.x2 * f, e.y2 * f];
const horizontal = ([, y, , y2]) => igual(y, y2);
const vertical = ([x, , x2]) => igual(x, x2);
const rueda = /\b(?:RUEDA|RODA|ROLDANA|CARRO)\w*/;
const lineaCorte = /^(?:DISCO\s*1|CORTE|CORTES(?:\s*-\s*LONA)?)$/;
const lineaDoblez = /^(?:DISCO\s*2|DOBLE[ZCES]+|BASTILLAS?)$/;
const capaTexto = /^(?:TEXTO|COTAS|REFERENCIAS?|0|VENT-PRE-NOIMPR)$/;
const marcasOllao = /^(?:ROTULADOR|MARCA[S]?|OLLAOS)$/;

function segmentos(entidades, patron, f) {
  return entidades.filter(e => patron.test(normalizar(e.capa))).flatMap(e => {
    if (e.tipo === 'LINE') return [tramo(e, f)];
    if (e.tipo !== 'LWPOLYLINE') return [];
    return e.puntos.flatMap(([x, y], i) => {
      const siguiente = e.puntos[i + 1] ?? (e.cerrada ? e.puntos[0] : undefined);
      return siguiente ? [[x * f, y * f, siguiente[0] * f, siguiente[1] * f]] : [];
    });
  });
}

function cubre(segmentos, coord, desde, hasta, esHorizontal) {
  const indice = esHorizontal ? 1 : 0;
  const intervalos = segmentos.filter(l => igual(l[indice], coord))
    .map(l => [Math.min(l[1 - indice], l[3 - indice]), Math.max(l[1 - indice], l[3 - indice])])
    .filter(([a, b]) => a <= hasta + eps && b >= desde - eps).sort((a, b) => a[0] - b[0]);
  let cursor = desde;
  for (const [a, b] of intervalos) {
    if (a > cursor + eps) break;
    cursor = Math.max(cursor, b);
    if (cursor >= hasta - eps) return true;
  }
  return false;
}

function rectangulos(segmentos) {
  const hs = segmentos.filter(l => horizontal(l) && Math.abs(l[2] - l[0]) >= 20);
  const vs = segmentos.filter(l => vertical(l) && Math.abs(l[3] - l[1]) >= 20);
  const resultado = [];
  for (const h of hs) {
    const [x, y, x2] = h;
    const extremos = vs.filter(v => (igual(v[0], x) || igual(v[0], x2)) && (igual(v[1], y) || igual(v[3], y)));
    for (const v of extremos) {
      const otroY = igual(v[1], y) ? v[3] : v[1];
      const b = caja(x, x2, y, otroY);
      if (!sanea(b) || resultado.some(r => mismaCaja(r, b))) continue;
      const otroX = igual(v[0], x) ? x2 : x;
      if (cubre(vs, otroX, b.y0, b.y1, false) && cubre(hs, otroY, b.x0, b.x1, true)) resultado.push(b);
    }
  }
  return resultado;
}

function cotasUtiles(entidades, f, proyeccion = 5) {
  return entidades.filter(e => e.tipo === 'DIMENSION').flatMap(e => {
    if (!Number.isFinite(e.medida)) return [];
    const l = [...e.p1, ...e.p2].map(n => n * f);
    const h = Math.abs(l[2] - l[0]), v = Math.abs(l[3] - l[1]);
    const eje = igual(h, e.medida) && v <= proyeccion ? 'h' : igual(v, e.medida) && h <= 5 ? 'v' : undefined;
    return eje ? [{ ...e, l, eje }] : [];
  });
}

function rectangulosAcotados(cotas) {
  const salida = [];
  const completas = cotas.filter(c => c.medida >= 20 && !/\b(?:HUECO|ROLLO|VENTANA)\b/.test(normalizar(c.texto)));
  for (const a of completas.filter(c => c.eje === 'h')) {
    for (const b of completas.filter(c => c.eje === 'v')) {
      const r = caja(a.l[0], a.l[2], b.l[1], b.l[3]);
      const anclada = [r.x0, r.x1].some(x => igual(x, b.l[0])) && [r.y0, r.y1].some(y => igual(y, a.l[1]));
      if (anclada && sanea(r)) salida.push({ ...r, cotas: [a.medida, b.medida], soloCotas: true });
    }
  }
  return salida;
}

function corteAlrededor(b, cortes) {
  return cortes.filter(c => dentro([b.x0, b.y0], c) && dentro([b.x1, b.y1], c) &&
    Object.keys(lados(b)).every(k => Math.abs(lados(b)[k] - lados(c)[k]) <= 35))
    .sort((a, c) => ancho(a) * alto(a) - ancho(c) * alto(c))[0];
}

function posicionBorde(b, x, y, margen, interior) {
  const distancias = [
    ['arriba', Math.abs(y - b.y1), entre(x, b.x0, b.x1, 4), y >= b.y1 - interior],
    ['abajo', Math.abs(y - b.y0), entre(x, b.x0, b.x1, 4), y <= b.y0 + interior],
    ['izquierda', Math.abs(x - b.x0), entre(y, b.y0, b.y1, 4), x <= b.x0 + interior],
    ['derecha', Math.abs(x - b.x1), entre(y, b.y0, b.y1, 4), x >= b.x1 - interior],
  ].filter(([, d, tramo, zona]) => d <= margen && tramo && zona).sort((a, b) => a[1] - b[1]);
  return distancias[0] && (!distancias[1] || distancias[1][1] > distancias[0][1] + eps) ? distancias[0][0] : undefined;
}

function contexto(b, textos, ruedas, talla) {
  const radio = Math.min(42, Math.max(16, 0.16 * Math.min(ancho(b), alto(b))));
  const cerca = textos.filter(e => dentro([e.x, e.y], b, radio + 8));
  const etiquetas = cerca.flatMap(e => {
    if (/\b(?:ARRIBA|ABAJO|LATERAL)\s*[^:\n]{0,15}:/i.test(e.valor) || e.valor.includes('\n')) return [];
    const a = leerAcabados(e.valor);
    if (!a.bastilla && !a.fijaciones.some(f => f.tipo !== 'perfil')) return [];
    const lado = posicionBorde(b, e.x, e.y, radio, 6);
    return lado ? [{ ...e, lado }] : [];
  });
  const giran = ruedas.filter(e => entre(e.x, b.x0, b.x1) && Math.abs(e.y - b.y1) <= 8);
  return { ...b, etiquetas, textosDentro: cerca.filter(e => dentro([e.x, e.y], b, 7)), ruedas: giran,
    coincide: talla ? Math.abs(ancho(b) - talla.ancho) + Math.abs(alto(b) - talla.caida) : undefined };
}

function cajasPlanta(entidades, textos, ruedas, factor, pedido) {
  const cortes = rectangulos(segmentos(entidades, lineaCorte, factor));
  const cotas = cotasUtiles(entidades, factor);
  const dobleces = rectangulos(segmentos(entidades, lineaDoblez, factor));
  const candidatos = [...dobleces, ...rectangulosAcotados(cotas)];
  const cajas = [];
  for (const b of candidatos) {
    if (cajas.some(c => mismaCaja(b, c))) continue;
    const corte = corteAlrededor(b, cortes);
    const datos = contexto(b, textos, ruedas, pedido);
    const apoyo = datos.etiquetas.some(e => leerAcabados(e.valor).bastilla) || datos.ruedas.length > 0;
    if (datos.soloCotas && !corte && !apoyo) continue;
    if (datos.soloCotas && corte && mismaCaja(b, corte) && !apoyo) continue;
    if (pedido && (Math.abs(ancho(b) - pedido.ancho) > Math.max(24, pedido.ancho * 0.18)
      || Math.abs(alto(b) - pedido.caida) > Math.max(22, pedido.caida * 0.035))) continue;
    if (!pedido && !apoyo) continue;
    if (!corte && !apoyo) continue;
    const puntuacion = (datos.soloCotas ? 0 : 14) + (corte ? 6 : 0) +
      (apoyo ? 15 : 0) + datos.etiquetas.length * 2 - (datos.coincide ?? 0) * 0.2;
    cajas.push({ ...datos, corte, puntuacion });
  }
  cajas.sort((a, b) => b.puntuacion - a.puntuacion);
  // Una misma lona puede tener cotas sobre el solape, el hueco y el borde acabado.
  const distintas = cajas.filter((b, i) => !cajas.slice(0, i).some(a => {
    const solape = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const altura = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return solape > 0.6 * Math.min(ancho(a), ancho(b)) && altura > 0.6 * Math.min(alto(a), alto(b));
  })).sort((a, b) => a.x0 - b.x0 || b.y1 - a.y1);
  if (!pedido?.otraCaida) return distintas;
  const irregulares = [];
  for (const h of cotasUtiles(entidades, factor, 120).filter(c => Math.abs(c.medida - pedido.ancho) <= 10 && c.eje === 'h')) {
    const [x0, x1] = [h.l[0], h.l[2]].sort((a, b) => a - b);
    const subidas = x => cotas.filter(c => c.eje === 'v' && Math.abs(c.l[0] - x) <= 1 &&
      [pedido.caida, pedido.otraCaida].some(d => Math.abs(c.medida - d) <= 15));
    for (const a of subidas(x0)) {
      for (const b of subidas(x1)) {
        if (igual(a.medida, b.medida) || !entre(h.l[1], Math.min(a.l[1], a.l[3]), Math.max(a.l[1], a.l[3]))) continue;
        const recuadro = caja(x0, x1, Math.min(a.l[1], a.l[3], b.l[1], b.l[3]), Math.max(a.l[1], a.l[3], b.l[1], b.l[3]));
        if (irregulares.some(c => mismaCaja(c, recuadro))) continue;
        irregulares.push({ ...recuadro, soloCotas: true, etiquetas: [], ruedas: [], textosDentro: [],
          irregular: { ancho: redondear(h.medida), caidaIzquierda: redondear(a.medida), caidaDerecha: redondear(b.medida) } });
      }
    }
  }
  return irregulares;
}

function leerCajetines(bruto) {
  const lineas = bruto.split(/\r?\n/);
  const atributos = [];
  let tipo;
  let valores = {};
  for (let i = 0; i + 1 < lineas.length; i += 2) {
    const codigo = Number(lineas[i]);
    if (codigo === 0) {
      if (tipo === 'ATTRIB') atributos.push(valores);
      tipo = lineas[i + 1].trim();
      valores = {};
    } else if (tipo === 'ATTRIB' && [1, 2].includes(codigo) && !(codigo in valores)) {
      valores[codigo] = limpiarMtext(lineas[i + 1]);
    }
  }
  const tecnico = atributos.filter(a => /^TECNICO(?:_.*)?$/.test(normalizar(a[2]))).map(a => a[1]);
  const of = atributos.filter(a => /^OF$/.test(normalizar(a[2]))).map(a => a[1]);
  return { tecnico: unicos(tecnico), of: unicos(of.filter(v => /^\d{5,}$/.test(v))) };
}
const unicos = l => [...new Set(l.filter(Boolean))];

export async function leerPlanoDxf(ruta) {
  const datos = leerDxf(ruta);
  const bruto = await fs.readFile(ruta);
  const utf8 = bruto.toString('utf8');
  const cajetin = leerCajetines(utf8.includes('\uFFFD') ? bruto.toString('latin1') : utf8);
  const escala = escalaCotas(datos.entidades.filter(e => e.tipo === 'DIMENSION'));
  const factor = escala?.factor ?? 1;
  const textos = datos.entidades.filter(e => e.valor && capaTexto.test(normalizar(e.capa)))
    .map(e => ({ valor: e.valor, x: e.x * factor, y: e.y * factor, h: e.h * factor }));
  const materiales = [...datos.entidades, ...[...datos.bloques]
    .filter(([k]) => k.startsWith('*Paper_Space')).flatMap(([, v]) => v)]
    .filter(e => e.valor && /\bMATERIAL(?:ES)?\s*:/i.test(e.valor)).map(e => e.valor);
  const ruedas = datos.entidades.filter(e => e.tipo === 'INSERT' && rueda.test(normalizar(e.bloque)))
    .map(e => ({ x: e.x * factor, y: e.y * factor, valor: e.bloque }));
  const circulos = datos.entidades.filter(e => e.tipo === 'CIRCLE' && marcasOllao.test(normalizar(e.capa)) && e.r * factor >= 0.25 && e.r * factor <= 4)
    .map(e => ({ x: e.x * factor, y: e.y * factor, radio: e.r * factor }));
  return { escala, cajetin, textos, materiales: unicos(materiales), circulos, ruedas,
    cotas: escala ? cotasUtiles(datos.entidades, factor) : [],
    cajas: pedido => escala ? cajasPlanta(datos.entidades, textos, ruedas, factor, pedido) : [] };
}

export function medirCaja(b, plano) {
  if (b.irregular) return { terminada: b.irregular, bastillas: {}, ollaos: {} };
  const bastillas = {};
  const ollaos = {};
  const circulos = plano.circulos.filter(e => dentro([e.x, e.y], b));
  const conocidos = circulos.map(e => ({ ...e, lado: posicionBorde(b, e.x, e.y, 13, 13) }));
  const marcas = Object.groupBy(conocidos, e => {
    if (e.lado) return e.lado;
    const alineados = bordes.filter(lado => {
      const vertical = lado === 'izquierda' || lado === 'derecha';
      const eje = vertical ? 'x' : 'y';
      return Math.abs(e[eje] - lados(b)[lado]) <= 13 &&
        conocidos.filter(otro => otro.lado === lado && igual(e[eje], otro[eje])).length >= 2;
    });
    return alineados.length === 1 ? alineados[0] : 'sin borde';
  });
  for (const lado of bordes) {
    const margenCorte = b.corte && redondear(Math.abs(lados(b)[lado] - lados(b.corte)[lado]));
    if (margenCorte > 0) bastillas[lado] = margenCorte;
    if (!marcas[lado]) continue;
    const vertical = lado === 'izquierda' || lado === 'derecha';
    const posiciones = marcas[lado].map(e => redondear(vertical ? e.y - b.y0 : e.x - b.x0));
    const distancias = marcas[lado].map(e => redondear(Math.abs(lados(b)[lado] - (vertical ? e.x : e.y))));
    const puntos = [...new Set(posiciones)].sort((a, b) => a - b);
    if (puntos.length < 2 && !b.etiquetas.some(e => e.lado === lado && leerAcabados(e.valor).fijaciones.some(f => f.tipo === 'ollaos'))) continue;
    ollaos[lado] = { tipo: 'ollaos', cantidad: puntos.length, desde: puntos[0], hasta: puntos.at(-1),
      origen: vertical ? 'esquina inferior' : 'esquina izquierda',
      distanciaAlBorde: [...new Set(distancias)].sort((a, b) => a - b),
      posiciones: puntos, pasos: puntos.slice(1).map((p, i) => redondear(p - puntos[i])) };
  }
  const posiciones = [...new Set(b.ruedas.map(e => redondear(e.x - b.x0)))].sort((a, b) => a - b);
  return {
    terminada: { ancho: redondear(ancho(b)), caida: redondear(alto(b)) },
    cortada: b.corte ? { ancho: redondear(ancho(b.corte)), caida: redondear(alto(b.corte)) } : undefined,
    bastillas, ollaos, ruedas: posiciones.length ? { cantidad: posiciones.length, posiciones, origen: 'esquina superior izquierda' } : undefined,
  };
}

export function medirCristales(plano, b) {
  if (!plano?.escala) return [];
  const etiquetas = plano.textos.filter(t => /^\s*(?:TRANSP\w*|CRISTAL)\b/.test(normalizar(t.valor)));
  const figuras = rectangulosAcotados(plano.cotas.filter(c => /VENT-PRE|CRISTAL/i.test(c.capa)));
  const candidatas = figuras.filter(r => etiquetas.some(t => dentro([t.x, t.y], r, 5)) &&
    (!b || dentro([r.x0, r.y0], b, 5) && dentro([r.x1, r.y1], b, 5) && alto(r) < alto(b) - 5));
  const porEtiqueta = etiquetas.map(t => candidatas.filter(r => dentro([t.x, t.y], r, 5))
    .sort((a, b) => ancho(a) * alto(a) - ancho(b) * alto(b))[0]).filter(Boolean);
  return porEtiqueta.filter((r, i) => !porEtiqueta.slice(0, i).some(anterior => mismaCaja(r, anterior))).map(r => ({
    ancho: redondear(ancho(r)), caida: redondear(alto(r)),
    material: etiquetas.find(t => dentro([t.x, t.y], r, 5)).valor,
    ...(b ? { desdeIzquierda: redondear(r.x0 - b.x0), desdeAbajo: redondear(r.y0 - b.y0) } : {}),
  }));
}

function cajetinPdf(filas, pedido) {
  // Se siguen las columnas de cada cajetín para distinguir técnico y revisión.
  const tecnicos = [];
  const ordenes = [];
  for (const [i, e] of filas.entries()) {
    if (normalizar(e.valor).replace(/[^A-Z0-9]/g, '') !== pedido) continue;
    const cerca = filas.slice(Math.max(0, i - 14), i + 14);
    const p = cerca.find(r => /^OF\s*:/.test(normalizar(r.valor)));
    const t = cerca.find(r => /^(?:TECNICO|DĠĐŶŝĐŽ)/i.test(r.valor) || /^TECNICO/.test(normalizar(r.valor)));
    const debajo = (h, predicado) => h && cerca.filter(r => predicado(r.valor) && Math.abs(r.x - h.x) < 70 && Math.abs(r.y - h.y) < 27 && r.y < h.y)
      .sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]?.valor;
    ordenes.push(debajo(p, v => /^\d{5,}$/.test(v)));
    tecnicos.push(debajo(t, v => /^[\p{Lu}][\p{Lu} .]{1,23}$/u.test(v) && !/^(?:CM|OF|FECHA)$/.test(v)));
  }
  return { tecnico: unicos(tecnicos), of: unicos(ordenes) };
}

export async function leerPlanoPdf(ruta, pedido) {
  const tarea = getDocument({ data: new Uint8Array(await fs.readFile(ruta)), disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  const paginas = [];
  try {
    const doc = await tarea.promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const pagina = await doc.getPage(i);
      const contenido = await pagina.getTextContent();
      const filas = contenido.items.filter(e => e.str?.trim()).map(e => ({
        valor: e.str.trim(), x: e.transform[4], y: e.transform[5],
      }));
      paginas.push({ pagina: i, filas, cajetin: cajetinPdf(filas, pedido) });
    }
    return paginas;
  } finally {
    await tarea.destroy();
  }
}
