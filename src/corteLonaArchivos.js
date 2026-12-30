import fs from 'node:fs/promises';
import { CARPETA_TECNICO } from './corteTecnicos.js';
import path from 'node:path';
import { generarCorteLona } from './domain/corteLona/index.js';
import { archivoCorte } from './domain/corteLona/opcionesArchivo.js';
import { corteLonaPendiente, letrasCorteCambiadas } from './corteLonaEstado.js';
import { authorNames } from './reviewRules.js';
import { resolveDirectoryTemplate, sanitizeOrderCode, writeFileAtomic } from './workflow.js';

export function exigirCorteAlDia(order, corteLona) {
  const pendientes = corteLonaPendiente(order, corteLona);
  if (!pendientes.length) return;
  const detalle = pendientes.map(p => `Toldo ${p.letra}: ${p.motivo === 'viejo' ? 'cambiaron las medidas o los ajustes' : 'falta generar el corte'}`).join(' · ');
  const error = new Error(`${detalle}. Genera el corte antes de continuar.`);
  error.statusCode = 409;
  throw error;
}

/**
 * Con plano revisado, lo que sale es ese plano: si no lleva los últimos datos ya se ha preguntado antes
 * («Usar este corte igualmente»). Sin plano, el cálculo guardado tiene que ser el de los datos del pedido.
 */
export function exigirCorteParaSalir(pedido, order) {
  if (letrasCorteCambiadas(order, pedido.corteLona)) {
    throw Object.assign(new Error('Han cambiado las letras de los toldos. Regenera el corte antes de continuar.'), { statusCode: 409 });
  }
  if (!pedido.corteConfirmado) exigirCorteAlDia(order, pedido.corteLona);
}

const segmento = value => Array.from(String(value || '')).filter(c => c.charCodeAt(0) >= 32).join('').trim().replace(/\.\./g, '').replace(/[<>:"/\\|?*]/g, '_').replace(/^\.+|\.+$/g, '').replace(/^_+|_+$/g, '') || 'SIN_TECNICO';

// Carpeta de cada técnico en BOT\Pendientes (Iván, 20/10/2026: «el autor que sea tiene su carpeta»), que se
// llaman distinto que en la web. Un técnico que no esté aquí usa su nombre tal cual.
export { CARPETA_TECNICO } from './corteTecnicos.js';
// Un pedido cogido por un compañero lleva los dos autores («ANA / LUIS»): la carpeta es la del último, el que lo lleva.
const carpetaTecnico = (tecnico) => {
  const autor = authorNames(tecnico).at(-1) ?? '';
  return CARPETA_TECNICO[autor.toUpperCase()] ?? segmento(autor);
};

export function carpetaCorte(template, order) {
  if (!template) throw new Error('Configura las carpetas del corte de lona antes de escribir sus archivos.');
  return resolveDirectoryTemplate(template, order.orderCode)
    .replaceAll('{TECNICO}', carpetaTecnico(order.technician))
    .replaceAll('{PEDIDO}', sanitizeOrderCode(order.orderCode));
}

/** Prepara todos los bytes antes de escribir; producción los añade a sus demás destinos. */
// `carpeta`: el borrador del flujo del DWG, en la carpeta de borradores en vez de la de planos (sin año ni técnico).
export async function prepararArchivosCorte({ order, corteLona, settings, oda, tipo, soloContenido = false, carpeta, codigoSalida }) {
  if (!settings.productionEnabled) return { files: [], avisos: tipo === 'plano' && corteLona ? ['Modo simulación: no se ha escrito el plano del corte.'] : [] };
  exigirCorteAlDia(order, corteLona);
  if (!corteLona?.toldos?.length) return { files: [], avisos: [] };
  const resultado = generarCorteLona(order, { ajustes: corteLona.ajustes, ofStockSacos: corteLona.ofStockSacos });
  // La vista previa sin OF lleva «SIN OF» en las piezas: eso nunca va a un archivo.
  if (resultado.sinOf?.length) {
    const error = new Error(`Falta la OF del toldo ${resultado.sinOf.join(', ')}: escríbela antes de guardar el corte.`);
    error.statusCode = 409;
    throw error;
  }
  const directory = soloContenido ? '' : carpeta ?? carpetaCorte(tipo === 'plano' ? settings.corteLonaPlanoDirectory : settings.corteLonaBotDirectory, { ...order, orderCode: codigoSalida || order.orderCode });
  const pedido = sanitizeOrderCode(codigoSalida || order.orderCode);
  const avisos = [];
  const files = [];
  // El plano del cristal de una cortina es el de su lona (`incluidoEn`): se escribe una vez.
  const propios = resultado.plano.filter((p) => !p.incluidoEn);
  const sufijo = (c) => propios.length > 1 ? ` (${segmento(c.codigoTela)}-${c.anchoRollo}${c.sinAnidar ? '-faldones' : ''}${c.manual ? '-manual' : ''})` : '';
  if (tipo === 'bot') {
    const archivo = archivoCorte(resultado.cortes, pedido);
    if (archivo) files.push({ type: 'corte-lona', filename: archivo.filename, savedPath: path.join(directory, archivo.filename), contents: Buffer.from(archivo.dxf, 'latin1') });
  } else {
    for (const plano of resultado.plano) {
      if (plano.incluidoEn) continue;
      let contents = Buffer.from(plano.dxf, 'utf8');
      let extension = 'dxf';
      if (oda.disponible) {
        try { contents = await oda.convertir(contents); extension = 'dwg'; }
        catch (error) {
          if (!['ENOENT', 'EACCES'].includes(error.cause?.code)) {
            console.error('Falló la conversión del plano', order.orderCode, error);
            throw new Error('No se pudo generar el DWG del corte. Avisa a informática.');
          }
        }
      }
      if (extension === 'dxf') avisos.push('Plano guardado en DXF 2018. No se pudo generar el DWG.');
      const filename = `${pedido}${sufijo(plano)} (plano).${extension}`;
      files.push({ type: 'plano-corte-lona', material: plano.codigoTela, filename, savedPath: path.join(directory, filename), contents });
    }
  }
  return { files, avisos };
}

export async function escribirPlanosCorte(input) {
  const salida = await prepararArchivosCorte({ ...input, tipo: 'plano' });
  const existentes = (await Promise.all(salida.files.map(async (file) => {
    try { await fs.stat(file.savedPath); return file.filename; }
    catch (error) { if (error.code !== 'ENOENT') throw error; return ''; }
  }))).filter(Boolean);
  if (existentes.length && input.confirmOverwrite !== true) return { files: [], avisos: salida.avisos, existentes };
  const files = [];
  for (const { contents, ...file } of salida.files) {
    await fs.mkdir(path.dirname(file.savedPath), { recursive: true });
    await writeFileAtomic(file.savedPath, contents, { conservarAnterior: true });
    files.push({ ...file, writtenAt: new Date().toISOString() });
  }
  return { files, avisos: salida.avisos };
}
