import path from 'node:path';
import type { OdaMinimo } from '../../cadPaginas/servicioCadPaginas.ts';
import { pedidoEntrega } from '../../entregas.js';
import { crearAlmacenConfirmaciones } from '../../flujoDwg/confirmaciones.js';
import { crearPlano } from '../../flujoPedidos/archivos.ts';
import { crearServicioBorradores } from '../../flujoPedidos/borradores.ts';
import { crearCarpetaPedidos, registrarRutasExtra, registrarRutasPedidos, registrarRutasSalida, type AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import { crearServicioPedidos, type DependenciasPedidos } from '../../flujoPedidos/servicio.ts';
import { crearAlmacenPedidos } from '../../remolques/flujo/almacen.ts';
import { codigoPedido } from '../../remolques/flujo/pedido.ts';
import { lineasBolsas, type CalculoBolsas } from '../calculo.ts';
import { prepararCorte } from '../corteGuardado.ts';
import { leerPedidoBolsas, type PedidoBolsas } from '../ficha.ts';
import { productoBolsas } from './producto.ts';
import type { PedidoBolsasGuardado } from './tipos.ts';

type Dependencias = DependenciasPedidos<PedidoBolsasGuardado>;
type Ajustes = Awaited<ReturnType<Dependencias['ajustes']>> & { remolquesRevisionDirectory?: string; draftsDirectory?: string };
type Rutas = Parameters<typeof registrarRutasPedidos<PedidoBolsasGuardado, CalculoBolsas>>[2];
type Manejador = Parameters<AppExpressMinima['get']>[1];
const base = '/api/bolsas';
/** Las que no miran el corte: no hay que esperar a que se calcule. */
const SIN_CORTE = /\/(pedidos(\/:orderCode(\/(guardar-registro|terminar|reabrir|papelera|destinos-entrega|corte-dwg|corte\/pdf))?)?|borradores\/:orderCode|borrador-corte\/estado)$/;

export function crearFlujoBolsas({ ajustes, oda, tecnicos, otroProducto, ...servicios }:
  Pick<Dependencias, 'tecnicos' | 'otroProducto' | 'coordina' | 'stockLona' | 'presentacionesPdf'> & { ajustes: () => Promise<Ajustes>; oda: OdaMinimo }) {
  const carpetaPedidos = crearCarpetaPedidos(productoBolsas.tipo, ajustes);
  const almacen = crearAlmacenPedidos<PedidoBolsasGuardado>({
    carpeta: carpetaPedidos, tipo: productoBolsas.tipo, nombre: 'bolsas',
    sinCarpeta: 'Falta la carpeta interna de remolques en Configuración: los pedidos de bolsas se guardan en su subcarpeta «bolsas».',
  });
  const confirmaciones = crearAlmacenConfirmaciones({ carpeta: async () => {
    const carpeta = await carpetaPedidos();
    return carpeta ? path.join(carpeta, 'cortes-confirmados') : '';
  } });
  const borradores = crearServicioBorradores(productoBolsas, {
    carpeta: async () => (await ajustes()).draftsDirectory || '', tecnicos,
    existePedido: async codigo => Boolean(await almacen.obtener(codigo) || await otroProducto(codigo)),
  });
  const pedidos = crearServicioPedidos(productoBolsas, {
    ...servicios, ajustes, tecnicos, otroProducto, almacen, carpetaPedidos, confirmaciones, borradores,
    plano: crearPlano(productoBolsas, { ajustes, oda }), avisarCambiosManualesDwg: true,
  });

  /** El flujo común calcula el corte sin poder esperar: se deja hecho antes, en su hilo. Un fallo aquí lo dice después la ruta. */
  async function prepararCortes({ params, body }: { params: Record<string, string>; body?: unknown }) {
    const cuerpo = (body ?? {}) as { pedido?: unknown; orderCode?: unknown }, listas: Pick<PedidoBolsas, 'elementos'>[] = [];
    let codigo = params.orderCode ?? cuerpo.orderCode;
    if (cuerpo.pedido) try { const p = leerPedidoBolsas(cuerpo.pedido); listas.push(p); codigo ??= p.orderCode; } catch { /* La ruta contesta qué falla. */ }
    if (typeof codigo === 'string') try {
      const guardado = await almacen.obtener(codigoPedido(codigo));
      if (guardado) {
        listas.push(guardado, pedidoEntrega(guardado) as PedidoBolsasGuardado);
        if (listas.length > 2) listas.push(pedidoEntrega({ ...guardado, elementos: listas[0].elementos }) as PedidoBolsasGuardado);
      }
    } catch { /* La ruta contesta qué falla. */ }
    await Promise.allSettled(listas.map(p => prepararCorte(lineasBolsas(p).lineas)));
  }
  function conCorte(app: AppExpressMinima): AppExpressMinima {
    const en = (metodo: 'get' | 'post' | 'put' | 'delete') => (ruta: string, manejar: Manejador) => app[metodo](ruta, SIN_CORTE.test(ruta) && !(metodo === 'post' && ruta === `${base}/pedidos`) ? manejar
      : async (req, res, next) => { await prepararCortes(req); return manejar(req, res, next); });
    return { get: en('get'), post: en('post'), put: en('put'), delete: en('delete') };
  }

  function registrar(app: AppExpressMinima, { rutaRemolques, sinOfsEnReservas }: Pick<Rutas, 'rutaRemolques' | 'sinOfsEnReservas'>) {
    const suya = conCorte(app);
    registrarRutasPedidos(suya, base, { pedidos, ajustes, rutaRemolques, sinOfsEnReservas });
    registrarRutasExtra(suya, base, productoBolsas, {
      pedidos, borradores, ajustes, oda, confirmaciones, rutaRemolques, obtenerPedidoOptional: codigo => almacen.obtener(codigo),
    });
    registrarRutasSalida(suya, base, pedidos, rutaRemolques);
  }
  return { almacen, pedidos, borradores, registrar };
}
