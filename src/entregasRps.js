import fs from 'node:fs/promises';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { codigoAnual, entregasPedido, inicioSerie, pasosEntrega, seleccionarEntrega, siguienteNumero, ofsEntrega, numeroEntrega } from './entregas.js';

const resolver = (ruta, codigo) => ruta.replaceAll('{YYYY}', `20${/^AR(\d{2})/i.exec(codigo)?.[1] ?? String(new Date().getFullYear()).slice(-2)}`).replaceAll('{PEDIDO}', codigo);
const normalizar = codigo => codigo.replaceAll('.', '').replace(/_(\d+)$/, '-$1').toUpperCase();

async function datosPdf(bytes) {
  const tarea = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  try {
    const pdf = await tarea.promise;
    const adjuntos = await pdf.getAttachments();
    for (const [clave, adjunto] of adjuntos instanceof Map ? adjuntos : Object.entries(adjuntos ?? {})) {
      if (!/\.(toldos|puertas|remolques|piscinas|bolsas)\.json$/i.test(adjunto.filename ?? clave)) continue;
      return JSON.parse(Buffer.from(adjunto.content ?? await pdf.getAttachmentContent(clave)).toString('utf8'));
    }
  } catch { /* Un PDF histórico sin datos sigue apareciendo como tal. */ }
  finally { await tarea.destroy(); }
  return null;
}

/** Solo lectura: la carpeta montada de RPS y las copias configuradas de la web. */
export async function catalogoEntregas(pedido, ajustes) {
  const codigo = normalizar(pedido.orderCode);
  const conocidos = new Map(entregasPedido(pedido).map(e => [e.numero, { ...e, origen: 'Web', modelos: modelos(e.instantanea, pedido) }]));
  const ocupados = new Set(conocidos.keys());
  const rutas = [...new Set([ajustes.rpsPlanteamientosDirectory, ajustes.remolquesPlanteamientosDirectory, ajustes.planteamientosDirectory].filter(Boolean).map(r => resolver(r, pedido.orderCode)))];
  for (const ruta of rutas) {
    let nombres;
    try { nombres = await fs.readdir(ruta); }
    catch (e) { if (e.code === 'ENOENT') continue; throw new Error(`No se puede leer la carpeta de planteamientos «${path.basename(ruta)}». Comprueba el acceso.`, { cause: e }); }
    for (const nombre of nombres) {
      const m = /^(.*)-(\d+)\.pdf$/i.exec(nombre);
      if (!m || normalizar(m[1]) !== codigo) continue;
      const numero = Number(m[2]);
      ocupados.add(numero);
      if (conocidos.has(numero)) continue;
      const fichero = path.join(ruta, nombre);
      const datos = await datosPdf(await fs.readFile(fichero));
      const entrega = datos && entregasPedido(datos).find(e => e.numero === numero);
      const esPvc = datos ? inicioSerie(datos) === 10 : numero >= 10;
      if (esPvc !== (inicioSerie(pedido) === 10)) continue;
      const fecha = entrega?.fecha ?? (await fs.stat(fichero)).mtime.toISOString();
      const pdfManualReciente = pedido.kind === 'toldos-testar-review' && !datos && Date.parse(fecha) > Date.parse(pedido.createdAt);
      conocidos.set(numero, { ...entrega, numero, fecha, ...(pdfManualReciente ? { pdfManualReciente } : {}), ofs: entrega?.ofs ?? [],
        modelos: modelos(entrega?.instantanea ?? datos, datos), origen: datos ? 'Web' : 'Excel antiguo',
        archivos: [{ filename: nombre, savedPath: fichero }] });
    }
  }
  const existentes = [...conocidos.values()].filter(e => inicioSerie(pedido) === 10 ? e.numero >= 10 : e.numero > 0).sort((a, b) => a.numero - b.numero);
  let siguiente = siguienteNumero(pedido, existentes.map(e => e.numero));
  while (ocupados.has(siguiente)) siguiente++;
  const numeroEnCurso = pedido.entregaActual;
  const pdfEnCurso = pedido.status !== 'PRODUCED' && existentes.some(e => e.numero === numeroEnCurso) &&
    (pedido.presentacionesPdf?.numero === numeroEnCurso || pedido.production?.files?.some(f => f.type === 'pdf' && f.filename.endsWith('-' + numeroEnCurso + '.pdf')));
  const pasos = pasosEntrega({ ...pedido, siguienteEntrega: pdfEnCurso ? numeroEnCurso : siguiente });
  const recomendado = (pdfEnCurso ? { numero: numeroEnCurso, modo: 'sustituir' } : pedido.destinoEntrega ?? pasos[0]) ?? { numero: pedido.entregaActual ?? siguiente, modo: 'nuevo', ofs: [] };
  // El PDF se escribe también en la carpeta del año: la pregunta de sustituir tiene que decir los dos nombres.
  const copiasAnuales = Object.fromEntries(existentes.map(e => [e.numero, `${codigoAnual({ ...pedido, entregaActual: e.numero })}.pdf`]));
  return { existentes, siguiente, recomendado, pasos, copiasAnuales, ...(pedido.kind === 'toldos-testar-review' ? { entregaCorte: numeroEntrega(pedido) } : {}) };
}

function modelos(p, pedido) {
  // Las fichas de piscina y de bolsas no llevan modelo individual. Todas usan el del resumen.
  if (['piscinas', 'bolsas'].includes(pedido?.kind)) return pedido.summary?.models ?? [];
  return [...new Set((p?.order?.awnings ?? p?.elementos ?? []).map(e => e.model ?? e.input?.modelo ?? e.tipo).filter(Boolean))];
}

export async function numerarEntrega(pedido, ajustes) {
  const catalogo = await catalogoEntregas(pedido, ajustes);
  const entregas = [...entregasPedido(pedido)];
  for (const e of catalogo.existentes) if (e.datos && e.instantanea && !entregas.some(a => a.numero === e.numero)) entregas.push(e);
  const p = { ...pedido, entregas, siguienteEntrega: catalogo.siguiente };
  return { ...p, entregaActual: pasosEntrega(p)[0]?.numero ?? pedido.entregaActual ?? catalogo.recomendado.numero };
}

export async function aplicarDestino(pedido, ajustes, entrada) {
  const catalogo = await catalogoEntregas(pedido, ajustes);
  const destino = entrada?.destinoEntrega ?? { numero: catalogo.recomendado.numero, modo: catalogo.recomendado.modo };
  const correccion = catalogo.pasos[0]?.modo === 'sustituir' ? catalogo.pasos[0] : null;
  if (correccion && (destino.modo !== 'sustituir' || destino.numero !== correccion.numero)) return { respuesta: { status: 409, cuerpo: {
    error: `Para corregir estas OF, sustituye la entrega ${correccion.numero}. Solo las OF nuevas pueden abrir otra entrega.` } } };
  const existente = catalogo.existentes.find(e => e.numero === destino.numero);
  if (!Number.isInteger(destino.numero) || destino.numero < inicioSerie(pedido) || !['nuevo', 'sustituir'].includes(destino.modo)
    || (destino.modo === 'nuevo' ? destino.numero !== catalogo.siguiente : !existente)) return { respuesta: { status: 409, cuerpo: { error: 'Los planteamientos han cambiado. Vuelve a elegir el destino de esta entrega.' } } };
  if (destino.modo === 'sustituir' && entrada?.confirmarEntrega !== true) return { respuesta: { status: 409, cuerpo: {
    needsEntregaConfirmation: true, entrega: destino.numero, existing: existente.archivos.map(a => a.filename),
    error: `Se sustituirán los archivos de la entrega ${destino.numero} y las reservas de sus OF en RPS.` } } };
  return { pedido: seleccionarEntrega({ ...pedido, siguienteEntrega: catalogo.siguiente }, destino), catalogo };
}

/**
 * Con el pedido ya generado no se elige otra entrega: se rehacen los archivos de la suya. Al cerrarla se borran sus OF
 * elegidas, y compararlas pedía regenerar siempre, también recién regenerado (Iván, 29/12/2026, AR2606102).
 */
export function necesitaPrepararDestino(antes, despues) {
  if (antes.status === 'PRODUCED') return false;
  return numeroEntrega(antes) !== despues.entregaActual || JSON.stringify(ofsEntrega(antes)) !== JSON.stringify(despues.ofsSeleccionadas ?? []) || antes.entregaPorPreparar === true;
}
