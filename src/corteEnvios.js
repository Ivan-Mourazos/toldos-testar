import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { carpetaCorte } from './corteLonaArchivos.js';
import { AWNING_NOUNS, generationBlock, uniqueOfs } from './reviewRules.js';
import { aprobacionToldos } from './toldosEditable.js';
import { codigoAnual, codigoEntrega, numeroEntrega } from './entregas.js';
import { prepararMaquina, fuenteCorte } from './corteMaquina.js';
import { dxfACmt } from './cmt/index.ts';

const fallo = (codigo, mensaje) => Object.assign(new Error(mensaje), { statusCode: codigo });

/**
 * Destinos y registro comunes a cualquier producto. Los adaptadores solo calculan el DXF y guardan el pedido.
 * A la máquina, `corteActual` manda el corte del pedido tal como está ahora (pasar a producción, «DXF de corte»); sin él
 * se repite el DXF del último envío registrado, si sigue vigente (el botón de la ficha).
 */
export async function enviarCorte({ pedido, order, settings, usuario, destino, corteActual = false, confirmarMaquina = false, confirmOverwrite = false,
  elementos, coordina, comprobarCorte, preparar, guardarRegistro, obtenerActual = async () => pedido, prepararSolo = false, ahora = () => new Date(), nombres = AWNING_NOUNS, nota = '', excepcionCorte = undefined, avisos = /** @type {string[]} */ ([]), convertir = dxfACmt }) {
  if (!settings.productionEnabled) throw fallo(403, 'Modo simulación: no se ha escrito ni enviado el corte.');
  if (!usuario) throw fallo(400, 'Elige quién eres en «Soy» antes de mandar o guardar el corte.');
  if (destino === 'maquina' && !settings.corteDirectoEnabled) throw fallo(409, 'Envío directo a la máquina sin activar en Configuración.');
  if (!['dxfs', 'maquina'].includes(destino)) throw fallo(400, 'Elige adónde va el corte: a la máquina o a la carpeta DXFs. Si la página lleva tiempo abierta, recárgala.');
  if (pedido.corteNoRegenerado) return { status: 409, cuerpo: { corteNoRegenerado: true,
    error: 'El corte no está regenerado con los últimos datos' } };
  const estado = aprobacionToldos(await coordina.statusOf(uniqueOfs(elementos), { fresh: true }));
  await comprobarCorte();
  const bloqueo = generationBlock(elementos, estado, nombres);
  if (bloqueo) throw fallo(estado.disponible ? 409 : 503, bloqueo);
  if (destino === 'maquina' && !confirmarMaquina) {
    const anterior = pedido.enviosCorte?.some(e => e.destino === destino && (e.entrega ?? 1) === numeroEntrega(pedido));
    return { status: 409, cuerpo: { needsMaquinaConfirmation: true, error: anterior ? 'Este corte ya se mandó a la máquina. ¿Seguro que quieres mandarlo otra vez?'
      : 'Se mandarán el DXF y el CMT a la máquina de corte. ¿Seguro?' } };
  }
  const carpeta = carpetaCorte(destino === 'maquina' ? settings.corteMaquinaDxfDirectory : settings.corteLonaDxfDirectory, order);
  const archivos = destino === 'maquina' && !corteActual ? [await fuenteCorte(pedido, () => preparar())] : await preparar();
  if (!archivos.length) throw fallo(409, 'Este pedido no tiene un corte disponible para enviar.');
  const codigoOrigen = codigoEntrega(pedido);
  // A la máquina nunca va con sufijo (Iván, 09/11/2026: formato AR2600000).
  // En la carpeta del año, la primera entrega sin sufijo y las siguientes con él.
  const codigoDestino = destino === 'maquina' ? pedido.orderCode : codigoAnual(pedido);
  let files = archivos.map(({ filename, contents }) => {
    if (path.basename(filename) !== filename || !filename.toLowerCase().endsWith('.dxf')) throw fallo(400, 'El nombre del DXF no es válido.');
    // Los bytes se conservan; solo cambia el nombre.
    if (filename === `${codigoOrigen}.dxf` || filename.startsWith(`${codigoOrigen} (`)) {
      filename = codigoDestino + filename.slice(codigoOrigen.length);
    }
    return { filename, contents, savedPath: path.join(carpeta, filename) };
  });
  if (new Set(files.map((f) => f.filename)).size !== files.length) throw fallo(400, 'Hay nombres de DXF repetidos: no se ha escrito nada.');
  if (destino === 'maquina') files = await prepararMaquina(files, settings, order, convertir);
  const ejecutar = async () => {
  let escritos = [];
  async function registrarSalida(parcial = false) {
    // El PDF puede haber actualizado el pedido después de preparar el envío.
    // La aceptación pertenece al corte que acabamos de publicar y debe conservarse.
    pedido = { ...await obtenerActual(), corteConfirmado: pedido.corteConfirmado, corteNoRegenerado: pedido.corteNoRegenerado };
    const fecha = ahora().toISOString();
    // `nota`: lo que hay que recordar del envío, p. ej. que el corte del DWG cambió después de revisarlo.
    const numero = (pedido.enviosCorte ?? []).filter(e => e.destino === destino).length + 1;
    const envio = { id: randomUUID(), numero, entrega: numeroEntrega(pedido), fecha, usuario, destino, carpeta, ...(parcial ? { parcial: true } : {}), ...(nota ? { nota } : {}), ...(excepcionCorte ? { excepcionCorte } : {}),
      archivos: escritos.map(({ filename, savedPath, contents }) => ({ filename, savedPath, ...(/\.dxf$/i.test(filename) ? { dxfBase64: Buffer.from(contents).toString('base64') } : {}) })) };
    const actualizado = { ...pedido, updatedAt: fecha, enviosCorte: [...(pedido.enviosCorte || []), envio] };
    try { await guardarRegistro(actualizado); }
    catch (error) {
      console.error('No se pudo registrar el envío a', carpeta, error);
      throw fallo(500, `El corte ya se ha escrito en «${path.basename(carpeta)}» sin registrar el envío. Avisa a informática antes de repetirlo.`);
    }
    return { status: 200, cuerpo: { ok: true, ...(destino === 'maquina' ? { mensaje: 'DXF y CMT mandados a la máquina de corte.' } : {}), envio, enviosCorte: actualizado.enviosCorte, ...(avisos.length ? { avisos } : {}) } };
  }
  const publicacion = await publicarArchivosCorte({ files, carpeta, confirmOverwrite,
    registrar: async (publicados, parcial) => { escritos = publicados; return registrarSalida(parcial); } });
  return publicacion;
  };
  if (prepararSolo) {
    const existing = (await Promise.all(files.map(async f => fs.stat(f.savedPath).then(() => f.filename, e => { if (e.code !== 'ENOENT') throw e; return ''; })))).filter(Boolean);
    if (existing.length && !confirmOverwrite) return { status: 409, cuerpo: { needsConfirmation: true, existing, carpeta } };
  }
  return prepararSolo ? { status: 200, cuerpo: { ok: true }, ejecutar } : ejecutar();
}

/**
 * Escribe el fichero directamente con su nombre, como cuando un técnico lo guarda a mano.
 * AR2605588 (17/11/2026): la máquina lee la carpeta por DFS (\\toldosgomez.local\DFS_POL\Maqcorte), que replica
 * a otro servidor. Lo que la web publicaba desde un `.corte-….tmp` con un enlace duro no se replicaba nunca
 * (DFS no copia los .tmp) y en la máquina no aparecía. Sin temporales ni enlaces, se replica como los demás.
 * Sin `sustituir`, `wx` falla si apareció otro con ese nombre desde la comprobación; si la escritura se corta,
 * se borra lo que esta llamada creó a medias.
 */
async function escribirComoAMano(destino, contenido, sustituir) {
  if (sustituir) { await fs.writeFile(destino, contenido); return; }
  let creado = false;
  try {
    const fichero = await fs.open(destino, 'wx');
    creado = true;
    try { await fichero.writeFile(contenido); } finally { await fichero.close(); }
  } catch (error) {
    if (creado) await fs.unlink(destino).catch(() => {});
    throw error;
  }
}

/** Comprueba todos los nombres antes de publicar. Cada fichero aparece completo y toda salida parcial se registra. */
export async function publicarArchivosCorte({ files, carpeta, confirmOverwrite = false, registrar }) {
  // Un DXF o CMT vacío no se corta (AR2605535, 16/11/2026: llegaron a la máquina con 0 bytes).
  const vacios = files.filter(f => !f.contents || Buffer.byteLength(f.contents) === 0).map(f => f.filename);
  if (vacios.length) throw fallo(409, `El corte está vacío (${vacios.join(', ')}). No se ha escrito nada.`);
  const existing = (await Promise.all(files.map(async file => {
    try { await fs.stat(file.savedPath); return file.filename; }
    catch (error) { if (error.code !== 'ENOENT') throw error; return ''; }
  }))).filter(Boolean);
  if (existing.length && !confirmOverwrite) return { status: 409, cuerpo: { needsConfirmation: true, existing, carpeta } };
  for (const file of files) {
    const dir = path.dirname(file.savedPath);
    if (!file.raizMaquina) { await fs.mkdir(dir, { recursive: true }); continue; }
    // Nunca mkdir recursivo desde la máquina: si desaparece el montaje después de preparar, no se recrea su raíz.
    const raiz = path.resolve(file.raizMaquina);
    if (!(await fs.stat(raiz).then(s => s.isDirectory(), () => false))) throw fallo(409, 'La carpeta de la máquina ya no está disponible. No se ha escrito nada.');
    const relativa = path.relative(raiz, dir);
    if (relativa.startsWith('..') || path.isAbsolute(relativa)) throw fallo(409, 'La carpeta del año está fuera de la carpeta de la máquina. No se ha escrito nada.');
    let actual = raiz;
    for (const parte of relativa.split(path.sep).filter(Boolean)) {
      actual = path.join(actual, parte);
      try { await fs.mkdir(actual); }
      catch (error) { if (error.code !== 'EEXIST' || !(await fs.stat(actual)).isDirectory()) throw error; }
    }
  }
  const escritos = [];
  // Comprobar todo antes de escribir permite preguntar por todos los archivos de una sola vez.
  for (const file of files) {
    try {
      await escribirComoAMano(file.savedPath, file.contents, confirmOverwrite);
      // Se comprueba en la carpeta lo que ha quedado: la red puede dejar el archivo a medias sin dar error.
      const tamano = (await fs.stat(file.savedPath)).size;
      if (tamano !== Buffer.byteLength(file.contents)) throw new Error(`en la carpeta ha quedado con ${tamano} bytes en vez de ${Buffer.byteLength(file.contents)}`);
      escritos.push(file);
    } catch (error) {
      if (escritos.length) {
        await registrar(escritos, true);
        console.error('Envío incompleto a', carpeta, file.filename, error);
        throw fallo(500, `Solo salió y se registró parte del corte en «${path.basename(carpeta)}»: falló ${file.filename}. Avisa a informática antes de repetirlo.`);
      }
      if (error.code === 'EEXIST') return { status: 409, cuerpo: { needsConfirmation: true, existing: [file.filename], carpeta } };
      throw error;
    }
  }

  return registrar(escritos, false);
}
