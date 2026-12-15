import { codigoAssa } from './leerCorte.js';
import { generarPanos420150, piezaDeVierteaguas } from './generar420150.js';
import plantilla from './geometriasPlantilla.json' with { type: 'json' };
import { CODIGO_VIERTEAGUAS, familiaTunel, medidasTunel, VIERTEAGUAS } from './tuneles.js';

export const esTecho = familia => ['430125', '430127', '430129'].includes(familia);

export function fechaLote(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('Elige la fecha de entrega.');
  // Cualquier día: Producción ya no entrega solo en sábado (Iván, 10/12/2026).
  const d = new Date(fecha + 'T12:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== fecha) throw new Error('La fecha de entrega no es válida.');
  return `LOTE ${fecha.slice(8)}-${fecha.slice(5, 7)}`;
}

export const entidadesVacias = () => ({ lineas: [], arcos: [], circulos: [], textos: [] });

export const MATERIAL_COMBURSA = { nombre: 'PLASTEL 8800 TE62 negra', anchoRolloMm: 2040, permitirEmpates: false, permitirGiro: false };

/** Lee las medidas de RPS y calcula el paño teórico para poder identificar el dibujo adecuado. */
export function calcularFamilia(l, { nkValidado = false, terminadoMm, indiceCuerpo = 0, unidos = false, soloMedidas = false,
  material = MATERIAL_COMBURSA } = {}) {
  const codigo = codigoAssa(l.CodArticle), tunel = familiaTunel(codigo);
  const familia = tunel ?? codigo?.slice(0, 6);
  const motivos = [], avisos = [], medidas = {};
  let texto = String(l.descripcion ?? '').toUpperCase().replace(/NW(?=\s*=?\s*\d)/g, 'NB');
  // Solo en esta variante: BW2670 de RPS coincide con el cuerpo de 2723 y el canalón de 2833.
  if (codigo === '430127-0070') texto = texto.replace(/\bBW2670\b/, 'NB2670');
  const vierteaguas = codigo === CODIGO_VIERTEAGUAS;
  if (!vierteaguas && !tunel && !['420102', '420148', '420150', '430125', '430127', '430129', '430172'].includes(familia)) motivos.push('Familia sin regla contrastada: preparación a mano.');
  if (!String(l.of_ ?? '').trim()) motivos.push('Falta la OF de RPS.');
  if (!Number.isSafeInteger(l.cantidad) || l.cantidad <= 0) motivos.push('La cantidad de RPS debe ser un entero positivo.');
  const roja = material.color === 'roja';
  const color = roja ? texto.replace(/\b(?:(?:RED|ROT|ROJ[OA])\b|RAL\s*3002\b)/g, '') : texto;
  if (/\b(?:RED|BLUE|ROT|BLAU|ROJ[OA]|AZUL|WHITE|WEISS|BLANC[OA])\b|RAL\s*(?!9005\b)\d{4}/.test(color) ||
    (roja && /\b(?:BLACK|NEGR[OA]|SCHWA(?:RZ?)?|RAL\s*9005)\b/.test(color))) {
    motivos.push(`Material o color distinto de PLASTEL ${roja ? 'roja' : 'negra'}: sin validación de material.`);
  }
  for (const m of texto.matchAll(/(NT|NB|NH|NK)\s*=?\s*(\d+(?:[.,]\d+)?)(\s*[+-]\s*\d+(?:[.,]\d+)?)?/g)) {
    const clave = m[1] === 'NK' && nkValidado ? 'NH' : m[1];
    const valor = Number(m[2].replace(',', '.'));
    if (clave === 'NK') motivos.push('NK: equivalencia con NH pendiente de contraste.');
    if (medidas[clave] !== undefined && medidas[clave] !== valor) motivos.push(`${clave} tiene dos medidas diferentes.`);
    medidas[clave] = valor;
    const ajuste = m[3]?.replace(/\s/g, '') ?? '';
    const permitido = !ajuste || (familia === '420102' && clave === 'NH' && ajuste === '-200') ||
      (esTecho(familia) && ((clave === 'NB' && ajuste === '+3') || (clave === 'NT' && ajuste === '+25'))) ||
      (familia === '420148' && ((clave === 'NB' && ajuste === '-8') || (clave === 'NT' && ajuste === '-5')));
    if (!permitido) motivos.push(`${clave}${ajuste}: suma o descuento sin validar para esta familia.`);
  }
  let nhCortaConfirmada = false;
  if (familia === '420150' && medidas.NH < 1000 && terminadoMm?.length === 2 &&
    terminadoMm.every(n => Number.isFinite(n) && n > 0) && medidas.NB > 1000 && terminadoMm[1] === medidas.NT) {
    const recuperada = (terminadoMm[0] - medidas.NB + 8) / 2;
    // Abrigos bajos (0109, 0116: NH=400): la ficha confirma la NH escrita; no está recortada.
    nhCortaConfirmada = recuperada === medidas.NH;
    if (!nhCortaConfirmada) {
      medidas.NH = recuperada;
      avisos.push('Descripción de RPS recortada: medida recuperada de la ficha de medidas de producción del cliente.');
    }
  }
  const requeridas = tunel || vierteaguas ? [] : familia === '420102' ? ['NH', 'NT'] : esTecho(familia) ? ['NB', 'NT'] : ['NB', 'NH', 'NT'];
  for (const k of requeridas) {
    const minimo = k === 'NT' || (k === 'NH' && nhCortaConfirmada) ? 100 : 1000;
    if (!Number.isFinite(medidas[k]) || medidas[k] < minimo) motivos.push(`Falta ${k} completa en la línea de RPS.`);
  }
  const trazabilidad = { referencia: l.CodArticle, pedido: l.CodOrder, linea: l.IDOrderLine, of: l.of_, numeroLinea: l.NumLine };
  const resultado = { estado: 'a-mano', familia, codigo, motivos, avisos, medidas, trazabilidad, cantidadPedida: l.cantidad, unidos,
    material };
  if (vierteaguas) {
    if (!/^ROOF W RAIN CHANNEL NT\s*=\s*600$/.test(texto.trim().replace(/\s+/g, ' '))) {
      motivos.push('La descripción de RPS difiere de la plantilla del techo con vierteaguas NT600.');
    }
    return motivos.length ? resultado : { ...resultado, ...VIERTEAGUAS, estado: 'generado', pieza: piezaDeVierteaguas() };
  }
  if (tunel) {
    const { corteMm, terminadoMm: cuerpoMm, fuentePlantilla, motivo } = medidasTunel(codigo, texto, medidas);
    if (motivo) motivos.push(motivo);
    if (corteMm?.[1] > material.anchoRolloMm) motivos.push('El paño de túnel no cabe en el rollo sin girar ni empatar.');
    if (motivos.length) return resultado;
    return { ...resultado, estado: 'generado', terminadoMm: cuerpoMm, fuentePlantilla, unidos: true,
      pieza: piezaDePlantilla(corteMm, []) };
  }
  if (motivos.length) return resultado;
  if (familia === '420150' && !soloMedidas) {
    const g = generarPanos420150({ ...l, descripcion: `NT${medidas.NT} NB${medidas.NB} NH${medidas.NH}` });
    return { ...resultado, ...g, avisos, familia, codigo, material };
  }
  const { NB, NH, NT } = medidas;
  const margen = { '430172': 10, '420150': 2, '420148': 5 }[familia];
  const largo = esTecho(familia) ? NB + 53 : familia === '420102' ? NH - 190 : NB + 2 * NH + margen;
  const ancho = NT + (esTecho(familia) ? 91 : familia === '420148' ? 61 : 66);
  if (ancho > material.anchoRolloMm) return { ...resultado, motivos: [`La pieza no cabe en el rollo de ${material.anchoRolloMm} mm sin girar ni empatar.`] };
  if (soloMedidas) return { ...resultado, estado: 'generado',
    terminadoMm: [largo - (esTecho(familia) ? 50 : 10), ancho - 66], pieza: { tipo: 'pano', medidasMm: [largo, ancho] } };
  const cuerpo = plantilla.cuerpos[codigo]?.[indiceCuerpo];
  if (['430127', '430129', '430172'].includes(familia) &&
    !cuerpo?.medidasMm.every((n, i) => Math.abs(n - [largo, ancho][i]) <= 1)) {
    return { ...resultado, motivos: ['Cuerpo sin forma de plantilla para estas medidas: agujeros y marcas a mano.'] };
  }
  return { ...resultado, estado: 'generado', terminadoMm: [largo - (esTecho(familia) ? 50 : 10), ancho - 66],
    pieza: piezaDePlantilla([largo, ancho], cuerpo?.operaciones ?? []) };
}

// Iván, 03/12/2026: las rayas largas se recortan y las cortas se desplazan enteras.
export const MARGEN_ROTULADOR = 15;
const juntoA = (valor, borde) => Math.abs(valor - borde) < .5;

function sobreCorte(x, y, [ax, ay, bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const longitud2 = dx * dx + dy * dy;
  if (!longitud2) return false;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / longitud2));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy) < .01;
}

export function separarRotuladorDelBorde(x1, y1, x2, y2, largo, ancho, margen = MARGEN_ROTULADOR, cortes = []) {
  const longitud = Math.hypot(x2 - x1, y2 - y1);
  if (!longitud) return [x1, y1, x2, y2];
  const enBorde = (x, y) => juntoA(x, 0) || juntoA(x, largo) || juntoA(y, 0) || juntoA(y, ancho);
  const ux = (x2 - x1) / longitud * margen, uy = (y2 - y1) / longitud * margen;
  if (longitud <= 3 * margen) {
    // Si solo toca un extremo, se avanza a lo largo de la marca hacia el extremo libre.
    const toca = (x, y) => enBorde(x, y) || cortes.some(corte => sobreCorte(x, y, corte));
    const inicio = toca(x1, y1), fin = toca(x2, y2);
    if (inicio !== fin) {
      const sentido = inicio ? 1 : -1;
      return [x1 + sentido * ux, y1 + sentido * uy, x2 + sentido * ux, y2 + sentido * uy];
    }
    // Una marca paralela sobre un mismo canto se desplaza perpendicularmente a él.
    const interior = (a, b, limite) =>
      (juntoA(a, 0) && juntoA(b, 0) ? margen : 0) - (juntoA(a, limite) && juntoA(b, limite) ? margen : 0);
    const dx = interior(x1, x2, largo), dy = interior(y1, y2, ancho);
    return [x1 + dx, y1 + dy, x2 + dx, y2 + dy];
  }
  const r = n => Math.round(n * 1000) / 1000;
  return [
    ...(enBorde(x1, y1) ? [r(x1 + ux), r(y1 + uy)] : [x1, y1]),
    ...(enBorde(x2, y2) ? [r(x2 - ux), r(y2 - uy)] : [x2, y2]),
  ];
}
const lineaSeparada = (l, largo, ancho, cortes) => {
  if (l.capa !== 'ROTULADOR' || l.curva) return l;
  const [x1, y1, x2, y2] = separarRotuladorDelBorde(l.x1, l.y1, l.x2, l.y2, largo, ancho, MARGEN_ROTULADOR, cortes);
  return { ...l, x1, y1, x2, y2 };
};

export function piezaDePlantilla([largo, ancho], operaciones) {
  const entidades = entidadesVacias();
  entidades.lineas.push(
    { capa: 'DISCO1', x1: 0, y1: 0, x2: 0, y2: ancho },
    { capa: 'DISCO1', x1: largo, y1: 0, x2: largo, y2: ancho },
    { capa: 'DISCO1', x1: 0, y1: ancho, x2: largo, y2: ancho });
  const cortes = operaciones.filter(p => p.tipo === 'raya' && !p.curva && /^(DISCO[12]|CUTTER)$/.test(p.capa))
    .map(p => [...p.a, ...p.b]);
  for (const p of operaciones) {
    if (p.tipo === 'raya') entidades.lineas.push(lineaSeparada({ capa: p.capa, x1: p.a[0], y1: p.a[1], x2: p.b[0], y2: p.b[1], ...(p.curva ? { curva: p.curva } : {}) }, largo, ancho, cortes));
    else if (Math.abs((p.hasta - p.desde) % 360) < 1e-7) entidades.circulos.push({ capa: p.capa, x: p.punto[0], y: p.punto[1], r: p.r });
    else entidades.arcos.push({ capa: p.capa, x: p.punto[0], y: p.punto[1], r: p.r, desde: p.desde, hasta: p.hasta });
  }
  return { tipo: 'pano', medidasMm: [largo, ancho], entidades };
}

export function desplazarEntidades(e, dx, dy) {
  return {
    lineas: e.lineas.map(l => ({ ...l, x1: l.x1 + dx, x2: l.x2 + dx, y1: l.y1 + dy, y2: l.y2 + dy })),
    arcos: e.arcos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })),
    circulos: e.circulos.map(c => ({ ...c, x: c.x + dx, y: c.y + dy })),
    textos: e.textos.map(t => ({ ...t, x: t.x + dx, y: t.y + dy })),
  };
}

export function unirEntidades(destino, origen) {
  for (const clave of ['lineas', 'arcos', 'circulos', 'textos']) destino[clave].push(...origen[clave]);
}

// Dos paños unidos a lo largo con una raya de rotulador en medio, para envarillar dos de un golpe y separarlos después
// (Tamara, 28/10/2026). Siempre en la 420102; en la 420150 solo con menos de 5 m de largo.
export const vanUnidos = g => g.familia === '420102' || (g.familia === '420150' && g.pieza.medidasMm[0] < 5000) ||
  ((esTecho(g.familia) || familiaTunel(g.codigo)) && g.unidos === true);

// La reducción del techo mantiene agujeros y marcas centrados; las dimensiones de los accesorios no se escalan.
export function piezaConAlto(pieza, alto) {
  if (alto === pieza.medidasMm[1]) return pieza;
  const dy = (alto - pieza.medidasMm[1]) / 2;
  const e = desplazarEntidades(pieza.entidades, 0, dy);
  // Los tres primeros trazos son el borde exterior; el resto conserva su distancia al eje.
  e.lineas = pieza.entidades.lineas.map((l, i) => i < 3 ?
    { ...l, y1: l.y1 === pieza.medidasMm[1] ? alto : l.y1, y2: l.y2 === pieza.medidasMm[1] ? alto : l.y2 } : e.lineas[i]);
  return { ...pieza, medidasMm: [pieza.medidasMm[0], alto], entidades: e };
}

function pareja(pieza) {
  const largo = pieza.medidasMm[0], e = entidadesVacias();
  unirEntidades(e, pieza.entidades);
  unirEntidades(e, desplazarEntidades(pieza.entidades, largo, 0));
  const union = l => l.capa === 'DISCO1' && Math.abs(l.x1 - largo) < .01 && Math.abs(l.x2 - largo) < .01;
  const cortes = e.lineas.filter(union);
  e.lineas = e.lineas.filter(l => !union(l));
  if (cortes.length) e.lineas.push(lineaSeparada({ ...cortes[0], capa: 'ROTULADOR' }, 2 * largo, pieza.medidasMm[1]));
  return { medidasMm: [2 * largo, pieza.medidasMm[1]], entidades: e };
}

export function calleDeCorte(pieza, alto, unidos) {
  const ajustada = piezaConAlto(pieza, alto);
  return unidos ? pareja(ajustada) : ajustada;
}

export function generarProgramas(g, { sueltas = false } = {}) {
  if (g.estado !== 'generado') return [];
  const ajustable = esTecho(g.familia) && g.medidas.NT === 600;
  const capacidad = sueltas ? 1 : ajustable ? 3 : Math.min(3, Math.floor(g.material.anchoRolloMm / g.pieza.medidasMm[1]));
  const porFila = vanUnidos(g) ? 2 : 1, total = g.cantidadPedida, juegos = Math.floor(total / (capacidad * porFila));
  const resto = total - juegos * capacidad * porFila;
  const cantidades = [[capacidad, porFila, juegos], [Math.floor(resto / porFila), porFila, 1], [resto % porFila, 1, 1]];
  return cantidades.filter(([filas, , r]) => filas > 0 && r > 0).map(([filas, enFila, repeticiones]) => {
    // Iván, 28/10/2026: 68 solo con tres o más en el ancho; sueltas y pilas de dos conservan 69,1.
    const alto = ajustable && filas >= 3 ? 680 : g.pieza.medidasMm[1];
    const fila = calleDeCorte(g.pieza, alto, enFila === 2), entidades = entidadesVacias();
    for (let i = 0; i < filas; i++) unirEntidades(entidades, desplazarEntidades(fila.entidades, 0, i * alto));
    entidades.textos.push({ capa: 'texto', x: 100, y: filas * alto + 120, h: 200,
      literal: true, valor: g.trazabilidad.referencia });
    entidades.textos.push({ capa: 'texto', x: 100, y: filas * alto + 420, h: 200,
      literal: true, valor: `x${repeticiones}` });
    return { panos: filas * enFila, filas, unidos: enFila === 2, repeticiones, largoMm: fila.medidasMm[0],
      anchoOcupadoMm: filas * alto, entidades };
  });
}
