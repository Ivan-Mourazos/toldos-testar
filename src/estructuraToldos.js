import fs from 'node:fs/promises';
import path from 'node:path';
import { codigoAnual, inicioSerie, numeroEntrega, pedidoEntrega } from './entregas.js';
import { resolveDirectoryTemplate, sanitizeOrderCode, writeFileAtomic } from './workflow.js';
import { isFabricOnlyModel } from './domain/modelBehavior.js';
import { buildOrderPlanteamientoPdf, buildPlanteamientoPlan } from './domain/planteamientoPdf.js';

const fallo = (statusCode, mensaje) => Object.assign(new Error(mensaje), { statusCode });

/** La estructura usa las OF de la entrega y las mismas hojas que el planteamiento. */
export function registrarEstructuraToldos(app, { obtener, ajustes, calcular, opcionesPdf, enviarPdf, locks = new Set() }) {
  const ruta = '/api/reviews/:orderCode/estructura';
  async function preparar(codigo) {
    const pedido = await obtener(codigo);
    const numero = numeroEntrega(pedido);
    const codigoNumerado = codigo + '-' + numero;
    const filename = codigoNumerado + ' (estructura).pdf';
    const anual = (numero === inicioSerie(pedido) ? codigoAnual(pedido) : codigoNumerado) + ' (estructura).pdf';
    const order = { ...pedidoEntrega(pedido).order, orderCode: codigoNumerado };
    if (!order.awnings.length) throw fallo(409, 'No hay OF en esta entrega.');
    if (order.awnings.every(t => isFabricOnlyModel(t.model))) throw fallo(409, 'Esta entrega solo lleva tela.');
    const calculation = await calcular(order);
    const sinHojaTelas = () => true;
    if (!buildPlanteamientoPlan(order, calculation, { sinHojaTelas }).structureEntries.length) {
      throw fallo(409, 'Faltan datos de la estructura. Completa el pedido antes de generar el PDF.');
    }
    const pdf = await buildOrderPlanteamientoPdf({ order, calculation, ...opcionesPdf({ codigoPedido: codigoNumerado }),
      sinHojaTelas, cadEmbudo: null, adjuntarRevision: false });
    return { pdf, filename, anual, codigoNumerado };
  }

  app.get(ruta, async (req, res, next) => {
    try {
      const { pdf, filename } = await preparar(sanitizeOrderCode(req.params.orderCode));
      enviarPdf(res, pdf, filename);
    } catch (error) { next(error); }
  });

  app.post(ruta, async (req, res, next) => {
    const codigo = sanitizeOrderCode(req.params.orderCode);
    if (locks.has(codigo)) return next(fallo(409, 'El pedido está ocupado. Espera y vuelve a guardar.'));
    locks.add(codigo);
    try {
      const settings = await ajustes();
      if (!settings.productionEnabled) throw fallo(403, 'La generación de archivos está desactivada.');
      if (!settings.planteamientosDirectory || !settings.reviewDirectory) {
        throw fallo(409, 'Configura las carpetas de planteamientos y del año antes de guardar el PDF de estructura.');
      }
      const { pdf, filename, anual, codigoNumerado } = await preparar(codigo);
      const destinos = [
        path.join(resolveDirectoryTemplate(settings.planteamientosDirectory, codigoNumerado), filename),
        path.join(resolveDirectoryTemplate(settings.reviewDirectory, codigo), anual),
      ];
      for (const [i, destino] of [...new Set(destinos)].entries()) {
        try {
          await fs.mkdir(path.dirname(destino), { recursive: true });
          await writeFileAtomic(destino, pdf);
        } catch (error) {
          console.error('No se pudo guardar el PDF de estructura de ' + codigo + ' en ' + destino + ':', error);
          throw fallo(503, i ? 'PDF guardado en planteamientos. No se pudo guardar la copia del año. Comprueba su carpeta y vuelve a guardar.'
            : 'No se pudo guardar el PDF de estructura. Comprueba la carpeta de planteamientos y vuelve a guardar.');
        }
      }
      res.json({ ok: true, mensaje: 'PDF de estructura guardado.' });
    } catch (error) { next(error); }
    finally { locks.delete(codigo); }
  });
}
