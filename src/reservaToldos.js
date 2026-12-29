import fs from 'node:fs/promises';
import path from 'node:path';
import { codigoEntrega, entregasPedido, pedidoEntrega } from './entregas.js';
import { materialesReserva } from './materialesEntrega.js';
import { normalizeOf, uniqueOfs } from './reviewRules.js';
import { generarToldosPermitido } from './toldosEditable.js';
import { comprobarLetrasToldos, directoryTemplateRoot, resolveDirectoryTemplate, sanitizeOrderCode, workflowReadiness, writeFileAtomic } from './workflow.js';
import { letraToldo } from './domain/awningCompleteness.js';
import { formOptions } from './domain/modelBehavior.js';
import { excludeFabricCodes, findNonAcrylicReservationFabrics } from './domain/reservationFabrics.js';
import { buildOfWorkbook } from './domain/reservationWorkbook.js';
import { normalizeOrder, normalizeReservation } from './domain/validation.js';

const fallo = (statusCode, mensaje) => Object.assign(new Error(mensaje), { statusCode });
const existe = ruta => fs.stat(ruta).then(() => true, error => { if (error.code === 'ENOENT') return false; throw error; });
const limpiarOf = of => String(of || '').replace(/[^a-z0-9_-]+/gi, '');

/** Lo que va a RPS. `telas` son las no acrílicas, que solo entran si se dice (`incluir`). */
export function prepararReserva(order, calculation, incluir) {
  const telas = findNonAcrylicReservationFabrics(order, calculation);
  const excluidas = incluir === false ? telas : [];
  const reserva = excludeFabricCodes(normalizeReservation({ orderCode: order.orderCode, ofs: calculation.ofs }), excluidas);
  return { telas, excluidas, reserva, materiales: materialesReserva(reserva) };
}

/** Un XLS por OF: el que recoge RPS y su copia con el código de la entrega. */
export function ficherosReserva(reserva, { carpeta, codigo }) {
  return reserva.ofs.map(bloque => {
    const of = limpiarOf(bloque.of);
    if (!of) throw new Error('Hay una OF sin número válido.');
    return { type: 'rps', of: bloque.of, filename: `${of}.xls`, archivedFilename: `${codigo}-${of}.xls`,
      savedPath: path.join(carpeta, `${of}.xls`), build: () => buildOfWorkbook(bloque) };
  });
}

/** «Reserva de material» por separado: también en un pedido generado o terminado, sin cambiar su estado. */
export function registrarReservaToldos(app, { obtener, ajustes, calcular, estadoOfs, apuntar, esperarCarpetas, locks = new Set() }) {
  async function reservar(codigo, entrada) {
    const usuario = typeof entrada.savedBy === 'string' ? entrada.savedBy.trim() : '';
    if (!formOptions.tecnicos.includes(usuario)) throw fallo(400, 'Elige quién eres en «Soy» antes de continuar.');
    const settings = await ajustes();
    const { productionReady, missing } = workflowReadiness(settings);
    if (!productionReady) throw fallo(403, missing.length ? `Las carpetas de salida no están configuradas: ${missing.join(', ')}.` : 'Activa las salidas manuales en Configuración.');
    const pedido = await obtener(codigo);
    comprobarLetrasToldos(pedido.order);
    const order = normalizeOrder(pedidoEntrega(pedido).order);
    if (!order.awnings.length) throw fallo(409, 'No hay OF en esta entrega.');

    const toldos = order.awnings.map((t, i) => ({ letter: letraToldo(t, i), of: t.of }));
    const aprobacion = await estadoOfs(uniqueOfs(toldos));
    const bloqueo = generarToldosPermitido(toldos, aprobacion);
    if (bloqueo) throw fallo(aprobacion.disponible ? 409 : 503, bloqueo);

    const calculation = await calcular(order);
    if (calculation.ofs.length !== order.awnings.length || calculation.diagnostics.some(d => d.level === 'error' || d.level === 'pending')) {
      throw fallo(409, 'Faltan datos en algún toldo. Completa el pedido antes de reservar el material.');
    }
    const { telas, reserva } = prepararReserva(order, calculation, entrada.includeNonAcrylicFabrics);
    if (telas.length && typeof entrada.includeNonAcrylicFabrics !== 'boolean') return { status: 409, cuerpo: { needsFabricConfirmation: true, fabrics: telas } };
    if (!reserva.ofs.length) throw fallo(409, 'No queda material que reservar.');

    // Si la carpeta de red no llega, crearla dejaría la reserva donde RPS no la ve.
    const plantillas = [settings.rpsUploadDirectory, settings.planteamientosDirectory];
    if ((await esperarCarpetas(plantillas.map(directoryTemplateRoot))).length) throw fallo(503, 'No se llega a la carpeta de RPS o a la de planteamientos. No se ha reservado nada: vuelve a probar en un momento.');
    const [carpeta, copias] = plantillas.map(p => resolveDirectoryTemplate(p, codigo));
    const ficheros = ficherosReserva(reserva, { carpeta, codigo: sanitizeOrderCode(codigoEntrega(pedido)) });

    const generadas = new Set([...(pedido.production?.files ?? []), ...entregasPedido(pedido).flatMap(e => e.archivos ?? [])]
      .filter(f => f.type === 'rps').map(f => normalizeOf(f.of)));
    const existing = [];
    for (const f of ficheros) {
      const of = normalizeOf(f.of), aparte = pedido.reservasAparte?.[of];
      if (await existe(f.savedPath)) existing.push(`OF ${of}: enviada, RPS todavía no la ha recogido`);
      else if (aparte) existing.push(`OF ${of}: reservada el ${new Date(aparte.fecha).toLocaleDateString('es-ES')} por ${aparte.usuario}`);
      else if (generadas.has(of) || await existe(path.join(carpeta, 'procesados', f.filename))) existing.push(`OF ${of}: ya reservada en RPS`);
    }
    if (existing.length && entrada.confirmarReserva !== true) {
      return { status: 409, cuerpo: { reservaExistente: true, existing, error: 'Este material ya se ha reservado. Si sigues, RPS sustituirá la reserva de la OF por la de ahora.' } };
    }

    const contenidos = await Promise.all(ficheros.map(f => f.build()));
    const fecha = new Date().toISOString(), hechas = {};
    let error;
    try {
      for (const [i, { type, of: numero, filename, archivedFilename, savedPath }] of ficheros.entries()) {
        const file = { type, of: numero, filename, archivedFilename, savedPath };
        await fs.mkdir(copias, { recursive: true });
        await writeFileAtomic(path.join(copias, file.archivedFilename), contenidos[i]);
        await fs.mkdir(carpeta, { recursive: true });
        await writeFileAtomic(file.savedPath, contenidos[i]);
        const of = normalizeOf(file.of);
        hechas[of] = { fecha, usuario, file };
      }
    } catch (e) { error = e; }
    const enviadas = Object.keys(hechas);
    if (enviadas.length) {
      try { await apuntar(codigo, hechas); }
      catch (e) {
        console.error(`Pedido ${codigo}: reserva enviada sin apuntar:`, e);
        throw fallo(500, `La reserva de la OF ${enviadas.join(', ')} ya está enviada a RPS, pero no se pudo apuntar en el pedido. Avisa a informática.`);
      }
    }
    if (error) {
      console.error(`Pedido ${codigo}: no se completó la reserva:`, error);
      throw fallo(500, `${enviadas.length ? `Reservada la OF ${enviadas.join(', ')}. ` : ''}No se pudo reservar la OF ${ficheros.map(f => normalizeOf(f.of)).filter(of => !hechas[of]).join(', ')}. Comprueba la carpeta de RPS y vuelve a probar.`);
    }
    return { status: 200, cuerpo: { ok: true, mensaje: `Reserva de material enviada a RPS: OF ${enviadas.join(', ')}.` } };
  }

  app.post('/api/reviews/:orderCode/reserva', async (req, res, next) => {
    const codigo = sanitizeOrderCode(req.params.orderCode);
    if (locks.has(codigo)) return next(fallo(409, 'Este pedido está ocupado. Espera un momento.'));
    locks.add(codigo);
    try {
      const r = await reservar(codigo, req.body ?? {});
      res.status(r.status).json(r.cuerpo);
    } catch (error) {
      next(error.code === 'ENOENT' ? fallo(404, 'No se encontró el pedido de revisión.') : error);
    } finally { locks.delete(codigo); }
  });
}
