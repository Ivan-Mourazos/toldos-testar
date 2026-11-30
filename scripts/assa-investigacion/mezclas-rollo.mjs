// Lee copias locales de DXF y de la vista de RPS. Sin acceso a red al analizar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { setTimeout as esperar } from 'node:timers/promises';
import { leerPlanoDxf } from '../lib/plano-dxf.mjs';
import { codigoAssa, extraerPanos } from '../../src/assa/leerCorte.js';
import { esTecho, MATERIAL_COMBURSA } from '../../src/assa/faseA.js';
import { cerca, filasPanos, pedidoDe, red, suma, unico } from './geometria.mjs';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const base = path.join(raiz, 'tmp', 'assa-mezclas');
const anios = [2025, 2026];
const rollo = MATERIAL_COMBURSA.anchoRolloMm;
const maxCalles = 3;
const umbralPiloto = 1000;
const familias = new Set(['420102', '420148', '420150', '430125', '430127', '430129', '430172']);
const techo = p => esTecho(p.codigo.slice(0, 6));
const plastelNegra = MATERIAL_COMBURSA.nombre;
const plastelRoja = 'PLASTEL 8800 TE62 roja';
const materialCanonico = nombre => nombre === 'PLASTEL roja' ? plastelRoja : nombre;
const anchoBase = p => techo(p) && cerca(p.alto, 680, .05) ? 691 : p.alto;
const anchoPiloto = p => techo(p) && cerca(anchoBase(p), 691, .05) ? 680 : p.alto;
const paletFinal = p => p.paletsOficina.length === 1 ? p.paletsOficina[0] : p.paletRps;
const rangos = ps => red(Math.max(...ps.map(p => p.largo)) - Math.min(...ps.map(p => p.largo)));
const extremos = p => [p.caja.x0, p.caja.x1];
const medidasIguales = (p, l, a) => cerca(p.medida, l, 1) && (cerca(p.alto, a, 1) || cerca(anchoBase(p), a, 1));
const json = ruta => JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^\uFEFF/, ''));
const opcional = ruta => fs.existsSync(ruta) ? json(ruta) : null;
const rutaFoto = fecha => path.join(base, 'rps', `${fecha}.json`);

function fechaDe(anio, nombre) {
  const m = /^LOTE[\s_]*(\d{1,2})[-_](\d{1,2})(?!\d)/i.exec(nombre);
  if (!m) return null;
  const fecha = [anio, m[2].padStart(2, '0'), m[1].padStart(2, '0')].join('-');
  const d = new Date(fecha);
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === fecha ? fecha : null;
}

function inventariar() {
  return anios.flatMap(anio => {
    const dir = path.join(base, 'dxf', String(anio));
    const encontrados = fs.readdirSync(dir).filter(n => /^LOTE.*\.dxf$/i.test(n)).sort();
    const manifiesto = opcional(path.join(base, `inventario-${anio}.json`));
    return unico([...(manifiesto ?? []).map(f => f.Name), ...encontrados]).map(nombre => ({
      anio, nombre, fecha: fechaDe(anio, nombre), ruta: path.join(dir, nombre),
      bytesOrigen: manifiesto?.find(f => f.Name === nombre)?.Length ?? null,
    }));
  });
}

function esSabado(fecha) {
  return fecha && new Date(fecha).getUTCDay() === 6;
}

async function capturarRps(fechas) {
  fs.mkdirSync(path.join(base, 'rps'), { recursive: true });
  for (const fecha of fechas) {
    const ruta = rutaFoto(fecha);
    const anterior = opcional(ruta);
    if (Array.isArray(anterior?.lineas) && anterior.lineas.every(l => 'of_' in l && l.entregaSolicitada === fecha)) continue;
    let datos;
    try {
      const respuesta = await fetch('http://192.168.0.90:4400/api/assa/lote/vista', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fecha }),
        signal: AbortSignal.timeout(15000), redirect: 'error',
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const { lineas, programas, paletsOficina } = await respuesta.json();
      datos = { fecha, paletsOficina, recogido: new Date().toISOString(),
        lineas: lineas.map(({ IDOrderLine, CodOrder, NumLine, CodArticle, cantidad, palet, corteMm, estado, descripcion, of_, entregaSolicitada }) =>
          ({ IDOrderLine, CodOrder, NumLine, CodArticle, cantidad, palet, corteMm, estado, descripcion, of_, entregaSolicitada })),
        programas: programas.flatMap(({ codigo, material, palet, tipo, calles }) =>
          unico(calles?.map(c => c.codigo) ?? [codigo]).map(codigo => ({ codigo, material, palet, tipo }))) };
    } catch (error) {
      datos = { fecha, error: error.message };
    }
    fs.writeFileSync(ruta, JSON.stringify(datos) + '\n');
    await esperar(1100);
  }
}

// Cada calle es una tira longitudinal indivisible. Uniones de rotulador conservan sus unidades.
function calles(grupos) {
  return grupos.flatMap(g => [...Map.groupBy(g.panos, p => p.tira ?
    [p.tira.x0, p.tira.x1, p.caja.y0, p.caja.y1].map(red).join('/') : p).values()].map(ps => {
    const p = ps[0];
    const caja = { ...p.caja, ...(p.tira ?? {}) };
    const rotulo = g.titulo.valor.trim();
    return { codigo: g.codigo, caja, largo: red(caja.x1 - caja.x0), alto: p.medidasMm[1],
      medida: p.medidasMm[0], unidades: ps.length, repet: g.repeticiones,
      rotulo, punto: g.titulo.punto, pedidoDxf: pedidoDe(rotulo),
      multiplicador: g.multiplicador?.punto ?? null };
  }));
}

function paletEspacial(p, encabezados) {
  const superiores = encabezados.filter(t => t.punto[1] >= p.caja.y1 - 1000);
  if (!superiores.length) return null;
  const [primero, segundo] = superiores.map(t => ({ t,
    distancia: Math.abs(t.punto[0] - p.punto[0]) + .1 * Math.abs(t.punto[1] - p.punto[1]),
  })).sort((a, b) => a.distancia - b.distancia);
  if (segundo && segundo.distancia - primero.distancia < 5000 && segundo.t.palet !== primero.t.palet) return null;
  return primero.t.palet;
}

function cruceRps(p, porReferencia, foto) {
  const ls = foto?.lineas?.filter(l => codigoAssa(l.CodArticle) === p.codigo && l.cantidad > 0) ?? [];
  const porMedida = ls.filter(l => Array.isArray(l.corteMm) && medidasIguales(p, ...l.corteMm));
  const posibles = ls.filter(l => !Array.isArray(l.corteMm) || porMedida.includes(l));
  const candidatos = p.pedidoDxf ? posibles.filter(l => l.CodOrder === p.pedidoDxf) : posibles;
  const pedidos = unico(candidatos.map(l => l.CodOrder).filter(Boolean));
  const palets = unico(candidatos.map(l => l.palet));
  const paletsOficina = candidatos.length && candidatos.every(l => foto.paletsOficina?.[l.IDOrderLine]?.length) ?
    unico(candidatos.flatMap(l => foto.paletsOficina[l.IDOrderLine])) : [];
  const medidas = porReferencia.filter(q => medidasIguales(q, p.medida, p.alto) || medidasIguales(q, p.medida, anchoBase(p)));
  const mismasUnidades = suma(medidas.map(q => q.unidades * q.repet)) === suma(candidatos.map(l => l.cantidad));
  const exacto = pedidos.length === 1 && mismasUnidades && candidatos.every(l => porMedida.includes(l));
  const materiales = unico((foto?.programas ?? []).filter(q => codigoAssa(q.codigo) === p.codigo && q.tipo !== 'canalon')
    .map(q => materialCanonico(q.material)).filter(Boolean));
  const materialRps = porMedida.length && materiales.length === 1 ? materiales[0] : null;
  return { pedido: p.pedidoDxf ?? (exacto ? pedidos[0] : null), evidenciaPedido: p.pedidoDxf ? 'DXF' : exacto ? 'RPS' : null,
    pedidoPorMedida: pedidos.length === 1 && candidatos.every(l => porMedida.includes(l)) ? pedidos[0] : null,
    candidatos: candidatos.map(l => [l.CodOrder, l.NumLine, l.cantidad, l.palet]),
    paletRps: exacto && palets.length === 1 ? palets[0] : null, paletsOficina, materialRps };
}

// Se cuentan las calles simultáneas entre cortes X. Una calle puede tener varias sueltas en serie.
function secciones(ps) {
  const xs = unico(ps.flatMap(p => extremos(p).map(red))).sort((a, b) => a - b);
  return xs.slice(1).flatMap((x1, i) => {
    const x0 = xs[i];
    if (x1 - x0 <= .05) return [];
    const x = (x0 + x1) / 2;
    const activas = ps.filter(p => p.caja.x0 < x && p.caja.x1 > x).sort((a, b) => a.caja.y0 - b.caja.y0);
    const solape = activas.some((p, j) => j && p.caja.y0 < activas[j - 1].caja.y1 - .05);
    return [{ largo: red(x1 - x0), activas, solape }];
  });
}

function caracterizar(f, encabezados, disco) {
  const ps = f.panos;
  const { x0, x1, y0, y1 } = f.caja;
  const ancho = red(y1 - y0);
  const largo = red(x1 - x0);
  const mayor = Math.max(...ps.map(p => p.largo));
  const alineada = [0, 1].some(i => ps.every(p => cerca(extremos(p)[i], extremos(ps[0])[i])));
  const repeticiones = unico(ps.map(p => p.repet));
  const veces = repeticiones.length === 1 && Number.isSafeInteger(repeticiones[0]) && repeticiones[0] > 0 ? repeticiones[0] : null;
  const palet = paletEspacial({ caja: f.caja, punto: [x0, y1] }, encabezados);
  const bordesLargo = disco.filter(p => cerca(p.a[1], p.b[1], .05) &&
    [y0, y1].some(y => cerca(p.a[1], y, .05)) && cerca(Math.min(p.a[0], p.b[0]), x0, .05) &&
    cerca(Math.max(p.a[0], p.b[0]), x1, .05)).length;
  const tramos = secciones(ps);
  const filas = Math.max(...tramos.map(s => s.activas.length));
  const referenciasEnAncho = Math.max(...tramos.map(s => unico(s.activas.map(p => p.codigo)).length));
  const valida = ancho <= rollo + .05 && filas <= maxCalles && tramos.every(s => s.activas.length && !s.solape);
  const material = unico(ps.map(p => p.material));
  // Se exige continuidad geométrica y un multiplicador compatible para sumar largos.
  const contable = valida && veces !== null && ps.every(p => familias.has(p.codigo.slice(0, 6))) && material.length === 1 &&
    [plastelNegra, plastelRoja].includes(material[0]);
  const pares = [];
  for (const [i, p] of ps.entries()) {
    const comparte = tramos.filter(s => s.activas.includes(p) && s.activas.some(q => q.codigo !== p.codigo));
    p.filasConOtras = Math.max(0, ...comparte.map(s => s.activas.length));
    for (const j of ps.keys()) {
      if (j > i && ps[j].codigo !== p.codigo && comparte.some(s => s.activas.includes(ps[j]))) pares.push([i, j]);
    }
  }
  return { ...f, ancho, largo, mayor, filas, referenciasEnAncho, delta: rangos(ps), alineada, valida, veces, contable, bordesLargo, palet,
    pares, material: material.length === 1 ? material[0] : null };
}

function analizarArchivo(entrada, foto) {
  const { ruta, ...f } = entrada;
  try {
    const contenido = fs.readFileSync(ruta);
    if (f.bytesOrigen !== null && f.bytesOrigen !== contenido.length) throw new Error('La copia difiere en tamaño del inventario.');
    const sha256 = createHash('sha256').update(contenido).digest('hex');
    const { modelo } = leerPlanoDxf(ruta);
    if (!modelo.length) throw new Error('El DXF no devuelve geometría.');
    const textos = modelo.filter(t => t.tipo === 'texto' && !t.deCota);
    const encabezados = textos.flatMap(t => {
      const m = /^PALETS?\s*(\d+)\s*$/i.exec(t.valor.trim());
      return m ? [{ ...t, palet: +m[1] }] : [];
    });
    const disco = modelo.filter(p => p.tipo === 'raya' && p.capa === 'DISCO1' && !p.deCota && !p.curva);
    const ps = calles(extraerPanos(modelo));
    const porReferencia = Map.groupBy(ps, p => p.codigo);
    for (const p of ps) {
      Object.assign(p, cruceRps(p, porReferencia.get(p.codigo), foto));
      p.paletDxf = paletEspacial(p, encabezados);
      p.material = p.materialRps ?? (p.codigo === '420150-0133' ? plastelRoja : plastelNegra);
    }
    const codigosSinCalle = unico(textos.map(t => codigoAssa(t.valor)).filter(c => c && !porReferencia.has(c))).sort();
    const franjas = filasPanos(ps).map((g, i) => ({ ...caracterizar(g, encabezados, disco), id: i + 1 }));
    return { ...f, sha256, entidades: modelo.length, palets: unico(encabezados.map(t => t.palet)),
      rotulosMaterial: unico(textos.map(t => t.valor.trim()).filter(s => /PLASTEL|PVC|(?:LONA\s+)?[123]\s*MM\b|\bROJ[AO]\b/i.test(s))),
      codigosSinCalle, franjas, unidades: suma(ps.map(p => p.unidades * p.repet)) };
  } catch (error) {
    return { ...f, error: error.message };
  }
}

function consumo(archivo) {
  const franjas = archivo.franjas.filter(f => f.contable);
  const aisladas = new Map();
  let ahorroLocal = 0;
  for (const f of franjas) {
    const porCodigo = Map.groupBy(f.panos, p => p.codigo);
    // Comparación fila a fila: se mantienen las coordenadas relativas de las calles de cada referencia.
    ahorroLocal += (suma([...porCodigo.values()].map(ps => Math.max(...ps.map(p => p.caja.x1)) - Math.min(...ps.map(p => p.caja.x0)))) - f.largo) * f.veces;
    for (const p of f.panos) {
      const clave = JSON.stringify([paletFinal(p) ?? f.palet, p.material, p.codigo, p.largo, anchoBase(p), p.unidades]);
      const grupo = aisladas.get(clave) ?? { p, calles: 0 };
      grupo.calles += f.veces;
      aisladas.set(clave, grupo);
    }
  }
  const conMezclas = red(suma(franjas.map(f => f.largo * f.veces)));
  const sinMezclas = red(suma([...aisladas.values()].map(({ p, calles: n }) => {
    const capacidad = Math.min(maxCalles, Math.floor(rollo / anchoPiloto(p)));
    return Math.ceil(n / capacidad) * p.largo;
  })));
  return { conMezclas, sinMezclas, ahorro: red(sinMezclas - conMezclas), ahorroLocal: red(ahorroLocal),
    contadas: franjas.length, pasadas: suma(franjas.map(f => f.veces)) };
}

// Dos pasadas completas que se podrían superponer desde X=0. Cada opción reutiliza sus piezas una vez.
function alternativas(archivo) {
  const elegibles = archivo.franjas.filter(f => f.contable && f.alineada && f.codigos.length === 1 && f.panos.length === f.filas);
  return elegibles.flatMap((a, i) => elegibles.slice(i + 1).flatMap(b => {
    if (a.codigos[0] === b.codigos[0] || a.material !== b.material || (a.palet && b.palet && a.palet !== b.palet)) return [];
    const ps = [...a.panos, ...b.panos];
    if (unico(ps.map(paletFinal).filter(p => p != null)).length > 1) return [];
    const delta = rangos(ps);
    if (ps.length > maxCalles || delta > umbralPiloto) return [];
    const nominal = red(suma(ps.map(anchoBase)));
    const ancho = nominal <= rollo || ps.length < maxCalles ? nominal : red(suma(ps.map(anchoPiloto)));
    if (ancho > rollo) return [];
    return [{ ids: [a.id, b.id], delta, ancho, nominal, palet: a.palet && b.palet ? a.palet : null,
      ambasMatRps: ps.every(p => p.materialRps), ahorro: red(Math.min(a.largo, b.largo) * Math.min(a.veces, b.veces)), ps }];
  }));
}

const num = n => n === null || n === undefined ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: 3 });
const fechaArchivo = f => f.fecha ?? `${f.anio} · sin fecha`;
const descripcion = (ps, conPedido = false) => [...Map.groupBy(ps, p =>
  [p.codigo, p.medida, p.alto, p.unidades, conPedido ? p.pedido : ''].join('|')).values()].map(([p, ...otros]) =>
  `\`${p.codigo}\` ${num(p.medida)} × ${num(p.alto)}${p.unidades > 1 ? ` (${num(p.unidades)} unidas a lo largo)` : ''}` +
  (otros.length ? ` × ${num(otros.length + 1)} calles` : '') + (conPedido && p.pedido ? ` (${p.pedido})` : '')).join(' + ');
const muestra = f => `${fechaArchivo(f)} · ${f.nombre} · tirada ${num(f.id)}`;
const ejemplo = (f, conPedido) => `${muestra(f)} — ${descripcion(f.panos, conPedido)}. Caja ${num(f.largo)} × ${num(f.ancho)} mm.`;
const tabla = (cab, filas) => [cab, cab.map(() => '---'), ...filas].map(f =>
  `| ${f.map(v => String(v).replaceAll('|', '\\|')).join(' | ')} |`).join('\n');
const frecuencias = (xs, clave) => [...Map.groupBy(xs, clave)].sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }));
const paresDe = f => f.pares.map(([i, j]) => [f.panos[i], f.panos[j]]);
const mezcla = f => f.referenciasEnAncho > 1;
const diferencias = xs => {
  const orden = xs.toSorted((a, b) => a - b);
  const q = p => orden[Math.max(0, Math.ceil(orden.length * p) - 1)] ?? null;
  return [orden.length, orden[0] ?? null, q(.25), q(.5), q(.75), q(.9), q(1)];
};

function resumenPares(mixtas, clave) {
  const grupos = Map.groupBy(mixtas.flatMap(f => paresDe(f).map(ps => ({ f, ps }))), ({ ps }) =>
    ps.map(p => clave(p.codigo)).sort().join(' + '));
  return [...grupos].map(([par, casos]) => ({ par, tiradas: new Set(casos.map(c => c.f)).size,
    diferencias: diferencias(casos.map(c => rangos(c.ps))),
    ejemplo: muestra(casos[0].f),
  })).sort((a, b) => b.tiradas - a.tiradas || a.par.localeCompare(b.par));
}

function tablaDiferencias(alineadas, otras, pares) {
  return tabla(['Medición', 'Casos', 'Mín.', 'P25', 'Mediana', 'P75', 'P90', 'Máx.'], [
    ['Rango dentro de una tirada con extremo común', ...diferencias(alineadas.map(f => f.delta)).map(num)],
    ['Rango dentro de una tirada escalonada o en serie', ...diferencias(otras.map(f => f.delta)).map(num)],
    ['Diferencia entre tiras de distinto código simultáneas', ...diferencias(pares.map(ps => rangos(ps))).map(num)],
    ['Diferencia entre paños unitarios de distinto código simultáneos', ...diferencias(pares.map(ps =>
      red(Math.abs(ps[0].medida - ps[1].medida)))).map(num)],
  ]);
}

function generarInforme(archivos, estadoRps, referencias, familiasParejas) {
  const leidos = archivos.filter(a => a.franjas);
  const errores = archivos.filter(a => a.error);
  const conDatos = leidos.filter(a => a.consumo.contadas);
  const franjas = leidos.flatMap(a => a.franjas.map(f => ({ ...f, fecha: a.fecha, anio: a.anio, nombre: a.nombre })));
  const validas = franjas.filter(f => f.contable);
  const mixtas = validas.filter(mezcla);
  const alineadas = mixtas.filter(f => f.alineada);
  const otras = mixtas.filter(f => !f.alineada);
  const pares = mixtas.flatMap(paresDe);
  const techos = mixtas.flatMap(f => f.panos.filter(p => techo(p) && p.filasConOtras > 1).map(p => ({ f, p })));
  const fueraDeAncho = franjas.filter(f => mezcla(f) && f.panos.some(techo) && f.ancho > rollo + .05);
  const todosConPedido = mixtas.filter(f => f.panos.every(p => p.pedido));
  const cruzaPedido = f => paresDe(f).some(([a, b]) => a.pedido && b.pedido && a.pedido !== b.pedido);
  const conPaletEspacial = mixtas.filter(f => f.panos.every(p => p.paletDxf != null));
  const crucesEspaciales = conPaletEspacial.filter(f => paresDe(f).some(([a, b]) => a.paletDxf !== b.paletDxf));
  const conPaletOficina = mixtas.filter(f => f.panos.every(p => p.paletsOficina.length === 1));
  const crucesOficina = conPaletOficina.filter(f => paresDe(f).some(([a, b]) => a.paletsOficina[0] !== b.paletsOficina[0]));
  const conMaterial = mixtas.filter(f => f.panos.every(p => p.materialRps));
  const crucesMaterial = franjas.filter(f => f.valida && mezcla(f) && paresDe(f).some(([a, b]) =>
    a.materialRps && b.materialRps && a.materialRps !== b.materialRps));
  const conRoja = validas.filter(f => f.panos.some(p => p.codigo === '420150-0133'));
  const candidatas = leidos.flatMap(a => a.alternativas.map(c => ({ ...c, fecha: a.fecha, anio: a.anio, nombre: a.nombre })));
  const mejores = candidatas.filter(c => c.palet && c.ambasMatRps).sort((a, b) => a.delta - b.delta || b.ahorro - a.ahorro);
  const sinCambiarAlto = mejores.find(c => c.ancho === c.nominal);
  const ejemplosCandidatos = [...Map.groupBy([sinCambiarAlto, ...mejores].filter(Boolean), c => c.fecha ?? c.nombre).values()]
    .map(cs => cs[0]).slice(0, 6);
  const mismaMedida = alineadas.filter(f => f.delta <= umbralPiloto);
  const mayorIgual = mixtas.filter(f => cerca(f.mayor, f.largo, .05));
  const conBorde = mayorIgual.filter(f => f.bordesLargo > 0);
  const mayorDelta = mixtas.toSorted((a, b) => b.delta - a.delta)[0];
  const masReferencias = mixtas.toSorted((a, b) => b.codigos.length - a.codigos.length)[0];
  const tresSimultaneas = mixtas.find(f => f.referenciasEnAncho === 3 && f.alineada);
  const consumoTotal = campo => num(suma(conDatos.map(f => f.consumo[campo])));
  const gruposFecha = Map.groupBy(leidos.filter(f => f.fecha), f => f.fecha);
  const fechaRpsSinLineas = estadoRps.filter(f => f.lineas === 0).map(f => f.fecha);
  const ligeras = alineadas.filter(f => f.delta <= 500).length;
  const nombreScript = '`scripts/assa-investigacion/mezclas-rollo.mjs`';

  return [
    '# COMBURSA · Mezclas de referencias en el rollo',
    `${num(leidos.length)} de ${num(archivos.length)} DXF abiertos (${anios.map(anio => `${num(leidos.filter(f => f.anio === anio).length)} de ${anio}`).join(' y ')}). ` +
    `Hay ${num(gruposFecha.size)} fechas legibles, ${num([...gruposFecha.values()].filter(fs => fs.length > 1).length)} con varios archivos, ` +
    `${num(leidos.filter(f => !f.fecha).length)} archivos sin fecha inequívoca y ${num(errores.length)} fallos de lectura. ` +
    `Se han medido ${num(validas.length)} tiradas dibujadas de las familias estudiadas, ${num(mixtas.length)} mixtas. ` +
    `${num(franjas.length - validas.length)} agrupaciones del lector quedan fuera del cálculo. ` +
    `La vista de RPS devuelve líneas en ${num(estadoRps.filter(f => f.lineas > 0).length)} de ${num(estadoRps.length)} sábados. ` +
    `La vista respondió sin líneas en ${fechaRpsSinLineas.join(', ') || 'ninguna fecha'}. ` +
    `El número de fallos o copias pendientes es ${num(estadoRps.filter(f => f.lineas === null).length)}.`,
    `Las cifras de este informe salen de ${nombreScript}. Los DXF se copiaron de maqcorte a \`tmp/assa-mezclas/dxf/<año>/\`. ` +
    `Las capturas de la ruta de lectura están en \`tmp/assa-mezclas/rps/\`. El detalle por archivo, tirada, rótulo, referencia, medidas, repetición, ` +
    `candidatos RPS y alternativas está en \`tmp/assa-mezclas/detalle.json\`, junto con las huellas de los DXF.`,
    '## Alcance de la medida',
    `Se estudian los cuerpos rectangulares reconocidos de ${[...familias].join(', ')} sobre rollo de ${num(rollo)} mm. ` +
    `Se unen las mitades y los tercios separados por una marca de rotulador en una sola tira longitudinal, conservando sus unidades. ` +
    `Se agrupan los cuerpos que tocan lateralmente y solapan en largo. Las secciones entre cortes X verifican la ocupación simultánea, ` +
    `incluidas las piezas cortas consecutivas en un mismo hueco. Una tirada se considera mixta cuando dos códigos coinciden en alguna sección del ancho. ` +
    `Para sumar rollo se exige una geometría sin solapes, como máximo ${num(maxCalles)} calles simultáneas y el mismo multiplicador en todas. ` +
    `El número de unidades sale de los paños reconocidos por el lector multiplicados por el \`xN\` de cada grupo.`,
    'La tirada es una reconstrucción del dibujo. El lector omite geometrías que no reconoce y puede tomar un rótulo vecino como título. ' +
    'El cálculo excluye accesorios, canalones y cortinas, además de geometrías fuera de los filtros anteriores. ' +
    'Los milímetros estimados corresponden a este subconjunto, sin los huecos del lienzo CAD, los recortes de arranque y parada ni las pérdidas de taller. ' +
    'Las revisiones y los complementos con una misma fecha se muestran por archivo, porque sumar las variantes podría duplicar piezas.',
    '## 1. Referencias, familias y largo de tirada',
    `En total se dibujaron ${frecuencias(mixtas, f => String(f.codigos.length)).map(([n, fs]) => `${num(fs.length)} tiradas con ${n} referencias`).join(', ')}. ` +
    `En simultáneo coinciden ${frecuencias(mixtas, f => String(f.referenciasEnAncho)).map(([n, fs]) => `${n} referencias en ${num(fs.length)} tiradas`).join(' y ')}. ` +
    `Se observan ${num(referencias.length)} parejas de códigos y ${num(familiasParejas.length)} parejas de familias, contando también variantes dentro de una misma familia. ` +
    `El detalle incluye todas las parejas y el número de tiradas en que se repiten.`,
    tablaDiferencias(alineadas, otras, pares) + '\n\nLargos en mm. Percentiles por rango más próximo, con cada tirada dibujada una vez. En las dos últimas filas se cuenta cada pareja de calles simultáneas del dibujo.',
    tabla(['Diferencia de largo de las tiras (mm)', 'Con extremo común', 'Escalonadas o en serie'],
      [[0, 100], [100, 500], [500, umbralPiloto], [umbralPiloto, 3000], [3000, Infinity]].map(([a, b], i) => [
        i === 0 ? `Hasta ${num(b)}` : Number.isFinite(b) ? `Más de ${num(a)} hasta ${num(b)}` : `Más de ${num(a)}`,
        ...[alineadas, otras].map(fs => num(fs.filter(f => (i === 0 || f.delta > a) && f.delta <= b).length)),
      ])),
    `La caja longitudinal mide lo mismo que la tira más larga en ${num(mayorIgual.length)} de ${num(mixtas.length)} tiradas mixtas. ` +
    `En ${num(conBorde.length)} de esos casos el DXF también dibuja un borde exterior DISCO1 de ese largo. ` +
    `Las ${num(mixtas.length - mayorIgual.length)} cajas restantes abarcan tiras escalonadas o varias sueltas encadenadas. ` +
    `Su largo se mide desde el primer al último corte X.`,
    ...[tresSimultaneas, masReferencias, mayorDelta].filter(Boolean).map(f => `- ${ejemplo(f)} Diferencia entre tiras extremas ${num(f.delta)} mm.`),
    '**Familias que coinciden en el ancho**',
    tabla(['Familias', 'Tiradas', 'Mín. / mediana / máx. (mm)'], familiasParejas.map(x => [x.par, num(x.tiradas),
      [x.diferencias[1], x.diferencias[3], x.diferencias[6]].map(num).join(' / ')])),
    '**Parejas de códigos más repetidas**',
    tabla(['Referencias', 'Tiradas', 'Mín. / mediana / máx. (mm)', 'Ejemplo'], referencias.slice(0, 12).map(x => [x.par, num(x.tiradas),
      [x.diferencias[1], x.diferencias[3], x.diferencias[6]].map(num).join(' / '), x.ejemplo])),
    '## 2. Altos de techo en el ancho compartido',
    'Cada fila cuenta tiras de techo dibujadas que comparten ancho con otro código. Las calles son las que coinciden en algún tramo X con ese techo y otra referencia. ' +
    'Las alturas distintas de 680 y 691 mm incluyen otros fondos y posibles rótulos de accesorios.',
    tabla(['Calles en simultáneo', 'Alto de techo (mm)', 'Tiras', 'Tiradas'], frecuencias(techos, ({ p }) => `${p.filasConOtras} / ${p.alto}`)
      .map(([k, cs]) => [...k.split(' / '), num(cs.length), num(new Set(cs.map(c => c.f)).size)])),
    ...[
      techos.find(({ f, p }) => f.fecha === '2026-11-28' && cerca(p.alto, 680, .05)),
      techos.find(({ f, p }) => f.alineada && p.filasConOtras === 3 && cerca(p.alto, 691, .05) && f.delta < 200),
      techos.find(({ f, p }) => f.fecha === '2026-11-07' && p.filasConOtras === 2 && cerca(p.alto, 680, .05)),
    ].filter(Boolean).map(({ f, p }) => `- ${ejemplo(f)} Techo de ${num(p.alto)} mm con ${num(p.filasConOtras)} calles.`),
    'Los ejemplos descartan una regla universal de 680 mm por contar tres calles. Hay techos de 691 mm con tres calles cuando ya caben. ' +
    'También hay techos de 680 mm con dos calles reconocidas. Conviene comprobar si esas dos calles ocupaban un resto, ' +
    'si faltaba un paño por reconocer o si se mantuvo un alto ya preparado.',
    `Otras ${num(fueraDeAncho.length)} agrupaciones mixtas con rótulo de techo exceden el ancho total de ${num(rollo)} mm y quedan fuera de las cifras. ` +
    (fueraDeAncho.some(f => cerca(f.ancho, 2048, .05)) ?
      `Para comprobar con taller, ${ejemplo(fueraDeAncho.find(f => cerca(f.ancho, 2048, .05)))} ` : '') +
    'El ancho medido pide revisar el dibujo o comprobar qué rollo se usó.',
    '## 3. Palets, pedidos y materiales',
    `**Pedidos.** En ${num(todosConPedido.length)} mixtas se identifica el pedido de todas las calles. ` +
    `En ${num(mixtas.filter(cruzaPedido).length)} se identifican dos pedidos distintos a la vez en el ancho. ` +
    `La identificación viene de un pedido escrito junto al código o del cruce unívoco por fecha, código, medidas y cantidad total reconocida de esa medida en el archivo. ` +
    `La cantidad de RPS es la solicitada y puede diferir del corte guardado.`,
    ...todosConPedido.filter(cruzaPedido).slice(0, 2).map(f => `- ${ejemplo(f, true)}`),
    `**Palets.** El rótulo de zona en el DXF aproxima el palet de preparación. En ${num(conPaletEspacial.length)} mixtas todas las calles tienen una zona inferida, ` +
    `con ${num(crucesEspaciales.length)} coincidencias entre zonas distintas. La vista devuelve el campo \`palet\` cumplimentado en ` +
    `${num(suma(estadoRps.map(f => f.paletsVista ?? 0)))} líneas. El reparto de oficina adjunto a la vista permite cruzar todas las calles ` +
    `en ${num(conPaletOficina.length)} mixtas. El recuento de tiradas con referencias de palets distintos en simultáneo es ${num(crucesOficina.length)}.`,
    ...crucesOficina.map(f => {
      const cruce = paresDe(f).find(([a, b]) => a.paletsOficina[0] !== b.paletsOficina[0]);
      return `- ${ejemplo(f, true)} En el reparto de oficina, ${cruce.map(p => `\`${p.codigo}\` va al palet ${num(p.paletsOficina[0])}`).join(' y ')}. ` +
        `El dibujo sitúa el conjunto en la zona del palet ${num(f.palet)}. Falta comprobar cómo se separaron las piezas tras el corte.`;
    }),
    `**Materiales y colores.** En ${num(conMaterial.length)} mixtas del alcance todas las calles tienen material identificado por un programa de la vista y una medida compatible. ` +
    `En el conjunto de geometrías válidas aparecen ${num(crucesMaterial.length)} cruces de materiales o colores distintos identificados simultáneamente. ` +
    `Para la referencia roja de catálogo \`420150-0133\`, el recuento es ${num(conRoja.length)} en tiradas elegibles y ${num(conRoja.filter(mezcla).length)} en mixtas.` +
    (conRoja.length ? ` ${ejemplo(conRoja[0])}` : '') + ' Para las familias del alcance sin material individual se usa el PLASTEL negro de catálogo como supuesto de cálculo. ' +
    'Los rótulos sueltos de material y las piezas multimaterial requieren un cruce propio.',
    '## 4. Ahorro estimado por lote',
    'La columna «Con mezcla» suma el largo de cada caja elegible por sus repeticiones. ' +
    '«Por referencia» coloca esas mismas tiras, sin deshacer uniones, agrupadas por referencia, largo, alto de base, material y palet dentro del archivo. ' +
    'Cada referencia ocupa hasta las calles que caben en el ancho, con el criterio actual para techos de fondo nominal 600. ' +
    'Se usa la zona dibujada como aproximación si el reparto final de palets no está disponible. ' +
    '«Ahorro» resta el largo con mezcla al largo por referencia. Puede ser negativo si al reunir todas las tiras iguales de un archivo salen menos pasadas. ' +
    'El ahorro bruto del detalle separa las referencias dentro de cada tirada conservando sus posiciones relativas y sin agrupar sobrantes de otras tiradas.',
    `En el conjunto de archivos, incluidos complementos y revisiones, la suma descriptiva es de ${consumoTotal('conMezclas')} mm con mezcla, ` +
    `${consumoTotal('sinMezclas')} mm por referencia y ${consumoTotal('ahorro')} mm de diferencia. ` +
    `El ahorro bruto local suma ${consumoTotal('ahorroLocal')} mm. ` +
    `Hay ${num(conDatos.length)} archivos con una estimación y ${num(conDatos.filter(f => f.consumo.ahorro < 0).length)} con diferencia negativa. ` +
    'Estas sumas cuentan cada versión y sirven para describir la muestra de planos.',
    ...leidos.filter(f => f.fecha === '2026-11-28').map(f =>
      `El ${f.fecha} suma ${num(f.consumo.ahorro)} mm de ahorro estimado en ${num(f.franjas.filter(g => g.contable && mezcla(g)).length)} tiradas mixtas.\n\n` +
      f.franjas.filter(g => g.contable && mezcla(g)).map(g => `- ${ejemplo({ ...f, ...g })} Diferencia ${num(g.delta)} mm.`).join('\n')),
    tabla(['Fecha', 'Archivo', 'Tiradas elegibles / leídas', 'Mixtas', 'Pasadas × rep.', 'Con mezcla (mm)', 'Por referencia (mm)', 'Ahorro (mm)'],
      archivos.toSorted((a, b) => a.anio - b.anio || (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999') || a.nombre.localeCompare(b.nombre, 'es')).map(f => {
        if (f.error) return [fechaArchivo(f), f.nombre, `Fallo: ${f.error}`, '—', '—', '—', '—', '—'];
        const { contadas, pasadas, conMezclas, sinMezclas, ahorro } = f.consumo;
        return [fechaArchivo(f), f.nombre, `${num(contadas)} / ${num(f.franjas.length)}`, num(f.franjas.filter(g => g.contable && mezcla(g)).length),
          ...(contadas ? [pasadas, conMezclas, sinMezclas, ahorro].map(num) : ['—', '—', '—', '—'])];
      })),
    '## 5. Piezas parecidas que se cortaron por separado',
    `Se compararon tiradas independientes de un solo código cada una. Se exige que entren completas en ${num(rollo)} mm, ` +
    `que su diferencia de largo sea como máximo ${num(umbralPiloto)} mm y que los datos disponibles de zona y material sean compatibles. ` +
    `Hay ${num(candidatas.length)} parejas candidatas, ${num(mejores.length)} con la misma zona de palet inferida y el mismo material según la vista. ` +
    `Las parejas pueden compartir una tirada de origen. Cada ahorro mostrado es individual, sin sumar opciones que compiten por esas piezas.`,
    tabla(['Fecha y archivo', 'Tiradas', 'Piezas (largo × alto en mm)', 'Zona', 'Ancho base → combinado (mm)', 'Δ largo (mm)', 'Ahorro si se combina (mm)'],
      ejemplosCandidatos.map(c => [`${fechaArchivo(c)} · ${c.nombre}`, c.ids.join(' + '), descripcion(c.ps), num(c.palet),
        c.ancho === c.nominal ? num(c.ancho) : `${num(c.nominal)} → ${num(c.ancho)}`, num(c.delta), num(c.ahorro)])),
    'Son contraejemplos geométricos. El orden de fabricación, los restos de rollo, las prioridades y el reparto final de esas piezas siguen pendientes de comprobar.',
    '## Criterio confirmado el 30/11/2026',
    `1. Empezar por tiras con un extremo común, diferencia máxima de ${num(umbralPiloto)} mm entre la mayor y la menor ` +
    `y hasta ${num(maxCalles)} calles dentro del ancho de rollo. El umbral cubre ${num(mismaMedida.length)} de ${num(alineadas.length)} mixtas con un extremo común ` +
    `(${num(ligeras)} quedarían con un límite de 500 mm). Las escalonadas y las piezas en serie quedan para otra fase.`,
    '2. Medir el largo de la tirada alineada por la tira mayor. Mantener uniones longitudinales y sentido de corte. Calcular el ahorro frente al lote por referencia ' +
    'antes de elegir una combinación y conservar el detalle de pedido, línea, OF y palet para cada paño.',
    `3. En las mezclas con techos de fondo nominal 600, usar 691 mm por defecto. Con tres calles, bajar a 680 mm los techos necesarios si a 691 mm la combinación supera ${num(rollo)} mm ` +
    'y al reducirlos cabe. Mantener el alto de plantilla para otros fondos y la regla vigente para tres calles de la misma referencia.',
    '4. Exigir el mismo material, color, ancho de rollo y palet. Permitir pedidos distintos con identificación de cada pieza. ' +
    'Las cortinas, los túneles, los canalones y las líneas a mano quedan fuera de las mezclas.',
    '## Repetición',
    'Ejecutar desde la raíz del worktree con Node y las copias locales en los mismos directorios.\n\n' +
    '```powershell\nnode scripts/assa-investigacion/mezclas-rollo.mjs --informe\n```',
    'Añadir `--capturar-rps` para completar las fechas ausentes o fallidas antes del análisis. La captura conserva las respuestas válidas presentes ' +
    'y espera más de un segundo entre peticiones a la ruta de vista. El análisis por defecto solo usa las copias locales.',
  ].filter(Boolean).join('\n\n') + '\n';
}

const inventario = inventariar();
const fechas = unico(inventario.map(f => f.fecha).filter(esSabado)).sort();
if (process.argv.includes('--capturar-rps')) await capturarRps(fechas);
const fotos = Object.fromEntries(fechas.map(fecha => [fecha, opcional(rutaFoto(fecha))]));
const archivos = inventario.map(f => {
  const datos = analizarArchivo(f, fotos[f.fecha]);
  if (datos.franjas) {
    datos.consumo = consumo(datos);
    datos.alternativas = alternativas(datos);
  }
  return datos;
});

const estadoRps = fechas.map(fecha => ({ fecha,
  lineas: fotos[fecha]?.lineas?.length ?? null, error: fotos[fecha]?.error ?? null,
  paletsVista: fotos[fecha]?.lineas?.filter(l => l.palet != null).length ?? null,
  lineasPaletsOficina: Object.keys(fotos[fecha]?.paletsOficina ?? {}).length,
}));
const mixtas = archivos.flatMap(a => (a.franjas ?? []).filter(f => f.contable && mezcla(f)).map(f => ({ ...a, ...f })));
const parejasReferencias = resumenPares(mixtas, codigo => codigo);
const parejasFamilias = resumenPares(mixtas, codigo => codigo.slice(0, 6));
fs.writeFileSync(path.join(base, 'detalle.json'), JSON.stringify({ archivos, fechas: estadoRps, parejasReferencias, parejasFamilias }, null, 2) + '\n');
if (process.argv.includes('--informe')) {
  const revision = process.argv.find(a => a.startsWith('--resultado-web='))?.split('=')[1];
  let informe = generarInforme(archivos, estadoRps, parejasReferencias, parejasFamilias);
  if (revision) {
    const { resultadoWeb } = await import('./resultado-mezclas.mjs');
    informe += '\n' + await resultadoWeb(archivos, fotos, revision, raiz, tabla) + '\n';
  }
  fs.writeFileSync(path.join(raiz, 'docs/modelos/assa-combursa-mezclas.md'), informe);
}
console.log(`${archivos.filter(f => f.franjas).length}/${archivos.length} DXF abiertos. Detalle en tmp/assa-mezclas/detalle.json.`);
