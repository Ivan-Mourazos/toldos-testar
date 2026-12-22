import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { normalizarPedido } from './pedidoSuelto.js';
import { prepararLote } from './lote.js';
import { leerLoteRps } from './rps.js';
import { fechaLote } from './faseA.js';
import { crearFlujoDwg } from '../flujoDwg/flujo.ts';
import { crearAlmacenConfirmaciones } from '../flujoDwg/confirmaciones.js';
import { writeFileAtomic } from '../workflow.js';
import { rutaParaTgmPedidos } from '../flujoDwg/rutaPc.js';
import { escribirDocumentoLote } from './documentoLote.js';
import { revisionOficinaDelLote } from './revisionesOficina.js';
import { lineasManuales } from './lineasManuales.js';

export const CARPETA_PRUEBAS_ASSA = '\\\\192.168.0.128\\Oftecnica\\Oficina Tecnica\\DXF PRUEBAS WEB';
const error = mensaje => Object.assign(new Error(mensaje), { statusCode: 409 });
const huella = dato => createHash('sha256').update(JSON.stringify(dato)).digest('hex');

/** Documento de oficina completo; el corte se mantiene en su recuadro independiente. */
export function planoDelLote(lote, { usarRevisionOficina = false, tecnico } = {}) {
  return escribirDocumentoLote(lote, usarRevisionOficina ? revisionOficinaDelLote(lote) : null, { tecnico });
}

export function crearServicioLotes({ carpeta = path.resolve('tmp/combursa'), oda = { disponible: false }, leer = leerLoteRps, preparar = prepararLote } = {}) {
  const base = path.resolve(carpeta), tmp = path.resolve('tmp');
  if (base.toLowerCase() !== path.resolve(CARPETA_PRUEBAS_ASSA).toLowerCase() && !base.startsWith(tmp + path.sep)) throw new Error('COMBURSA solo escribe en tmp o en DXF PRUEBAS WEB durante esta fase.');
  const pendientes = new Set();
  const identificar = input => {
    if (Object.hasOwn(input, 'pedido') === Object.hasOwn(input, 'fecha')) {
      throw error('Indica solo la fecha de entrega o solo el número de pedido.');
    }
    if (Object.hasOwn(input, 'pedido')) {
      const pedido = normalizarPedido(input.pedido);
      return { pedido, clave: pedido.nombre, anio: pedido.anio };
    }
    fechaLote(input.fecha);
    return { clave: input.fecha, anio: input.fecha.slice(0, 4) };
  };
  const obtener = async (input, { pedido, clave, anio } = identificar(input)) => {
    // Las líneas a mano se suman a las de RPS; si RPS falla, el técnico puede seguir solo con ellas (Iván, 10/12/2026).
    const manuales = lineasManuales(input.manuales, input.fecha, pedido?.codigo), sinRps = !pedido && input.sinRps === true;
    const lineas = pedido || sinRps ? manuales : [...await leer(input.fecha), ...manuales];
    const sueltas = input.sueltas ?? {};
    if (typeof sueltas !== 'object' || Array.isArray(sueltas) || Object.values(sueltas).some(v => typeof v !== 'boolean')) throw error('Las opciones por referencia deben ser casillas de sueltas.');
    const palets = input.palets ?? {};
    if (typeof palets !== 'object' || Array.isArray(palets) || Object.values(palets).some(v => !Number.isSafeInteger(v) || v < 1 || v > 99)) throw error('El palet de cada línea debe ser un número del 1 al 99.');
    const lote = preparar(input.fecha, lineas, sueltas, undefined, { palets, pedido });
    if (sinRps) lote.avisos.unshift('Lote sin RPS: solo lleva las líneas metidas a mano.');
    const revision = revisionOficinaDelLote(lote);
    const ordenadas = o => Object.entries(o).sort(([a], [b]) => a.localeCompare(b));
    const firma = huella({ lineas, sueltas: ordenadas(sueltas), palets: ordenadas(palets), version: 4,
      corte: lote.entidades });
    const raiz = path.join(base, 'COMBURSA', anio);
    const borradores = path.join(raiz, 'Borradores'), interno = path.join(raiz, 'Registro');
    const manifest = path.join(interno, clave + '.json');
    const confirmaciones = crearAlmacenConfirmaciones({ carpeta: async () => path.join(interno, 'Confirmaciones') });
    const flujo = crearFlujoDwg({ ajustes: async () => ({ productionEnabled: true, corteBorradoresDirectory: borradores,
      corteBorradoresRed: rutaParaTgmPedidos(borradores), corteLonaPlanoDirectory: borradores }), confirmaciones,
      leer: async ruta => (await oda.convertir(await fs.readFile(ruta), { desde: 'dwg', hasta: 'dxf' })).toString('utf8'),
      escribir: async f => { await fs.mkdir(path.dirname(f.savedPath), { recursive: true }); await writeFileAtomic(f.savedPath, f.contenido); } });
    return { lote, revision, firma, raiz, borradores, manifest, flujo, confirmaciones };
  };
  const leerManifest = async ruta => {
    try { return JSON.parse(await fs.readFile(ruta, 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  };
  const guardar = async (ruta, datos) => { await fs.mkdir(path.dirname(ruta), { recursive: true }); await writeFileAtomic(ruta, JSON.stringify(datos, null, 2)); };
  const vigente = async ctx => {
    const anterior = await leerManifest(ctx.manifest);
    if (!anterior || anterior.firma !== ctx.firma) throw error(ctx.lote.pedido
      ? 'El corte no coincide con el pedido. Abre el corte y vuelve a generarlo antes de confirmar.'
      : 'Han cambiado RPS o las opciones: abre el corte y genéralo de nuevo antes de confirmar.');
    return anterior;
  };
  const accion = fn => async input => {
    const destino = identificar(input);
    const tipo = destino.pedido ? 'pedido' : 'lote';
    if (!String(input.savedBy ?? '').trim()) throw error(`Elige quién eres antes de preparar o confirmar el ${tipo}.`);
    if (pendientes.has(destino.clave)) throw error(`Este ${tipo} está ocupado: espera un momento.`);
    pendientes.add(destino.clave);
    try { return await fn(await obtener(input, destino), input); }
    finally { pendientes.delete(destino.clave); }
  };
  return {
    async vista(input) {
      const ctx = await obtener(input);
      const paletsOficina = ctx.revision && Object.fromEntries(ctx.lote.lineas.map(l => [
        l.IDOrderLine, ctx.revision.lineas.find(r => r.CodOrder === l.CodOrder && r.NumLine === l.NumLine)?.palets,
      ]));
      return { ...ctx.lote, paletsOficina, destino: base, dwgDisponible: oda.disponible };
    },
    abrir: accion(async (ctx, input) => {
      if (!ctx.lote.programas.length) throw error('No hay corte validado para preparar: todas las líneas quedan a mano.');
      if (!ctx.lote.paletsCompletos) throw error('Pon el palet de todas las líneas del corte antes de abrirlo.');
      if (!oda.disponible) throw error(`Configura ODA para preparar y abrir el DWG del ${ctx.lote.pedido ? 'pedido' : 'lote'}.`);
      const respuesta = await ctx.flujo.borrador({ orderCode: ctx.lote.nombre, regenerar: input.regenerar === true,
        preparar: async carpeta => ({ avisos: ctx.lote.aMano ?
          [`${ctx.lote.aMano} líneas a mano: no están incluidas en este corte.`] : [],
          fichero: { filename: ctx.lote.nombre + '.dwg', savedPath: path.join(carpeta, ctx.lote.nombre + '.dwg'),
            contenido: await oda.convertir(Buffer.from(planoDelLote(ctx.lote, ctx.lote.pedido ? { tecnico: String(input.savedBy).trim() } : {}), 'utf8')) } }) });
      if (!respuesta.cuerpo.existente) {
        await ctx.confirmaciones.borrar(ctx.lote.nombre);
        await guardar(ctx.manifest, { firma: ctx.firma, reparto: ctx.lote.reparto,
          ...ctx.lote.pedido ? { pedido: ctx.lote.pedido } : { fecha: input.fecha } });
      }
      return respuesta.cuerpo;
    }),
    confirmar: accion(async (ctx, input) => {
      await vigente(ctx);
      const respuesta = await ctx.flujo.confirmar(ctx.lote.nombre, input.savedBy);
      if (respuesta.status !== 200) throw error(respuesta.cuerpo.error);
      const c = await ctx.confirmaciones.leer(ctx.lote.nombre);
      await ctx.confirmaciones.guardar(ctx.lote.nombre, { ...c, firmaRps: ctx.firma });
      return respuesta.cuerpo;
    }),
    mandar: accion(async ctx => {
      const anterior = await vigente(ctx);
      const c = await ctx.confirmaciones.leer(ctx.lote.nombre);
      if (!c || c.firmaRps !== ctx.firma) throw error('Abre el DWG y pulsa Confirmar corte antes de enviar.');
      const corte = await ctx.flujo.corteDelDwg({ ...c, plano: path.join(ctx.borradores, c.filename) });
      if (corte.huella !== c.huella) throw error('El DWG ha cambiado: revísalo y vuelve a confirmar el corte.');
      if (anterior.envio) return { ...anterior.envio, yaEnviado: true };
      const carpetaDxf = path.join(ctx.raiz, 'DXF'), ruta = path.join(carpetaDxf, ctx.lote.nombre + '.dxf');
      await fs.mkdir(carpetaDxf, { recursive: true });
      // wx protege también frente a un segundo proceso o a la pérdida del registro después de escribir.
      await fs.writeFile(ruta, Buffer.from(corte.dxf, 'latin1'), { flag: 'wx' });
      const envio = { ruta, huella: corte.huella, fecha: new Date().toISOString() };
      await guardar(ctx.manifest, { ...anterior, envio });
      return envio;
    }),
  };
}
