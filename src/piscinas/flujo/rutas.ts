import path from 'node:path';
import type { OdaMinimo } from '../../cadPaginas/servicioCadPaginas.ts';
import { crearAlmacenConfirmaciones } from '../../flujoDwg/confirmaciones.js';
import { crearPlano } from '../../flujoPedidos/archivos.ts';
import { crearServicioBorradores } from '../../flujoPedidos/borradores.ts';
import { crearCarpetaPedidos, registrarRutasExtra, registrarRutasPedidos, registrarRutasSalida, type AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import { crearServicioPedidos, type DependenciasPedidos } from '../../flujoPedidos/servicio.ts';
import { crearAlmacenPedidos } from '../../remolques/flujo/almacen.ts';
import type { CortePiscinas } from '../corte.ts';
import { pasoReserva } from './pasoReserva.ts';
import { productoPiscinas } from './producto.ts';
import type { PedidoPiscinasGuardado } from './tipos.ts';

type Dependencias = DependenciasPedidos<PedidoPiscinasGuardado>;
type Ajustes = Awaited<ReturnType<Dependencias['ajustes']>> & { remolquesRevisionDirectory?: string; draftsDirectory?: string; rpsUploadDirectory?: string };
type Rutas = Parameters<typeof registrarRutasPedidos<PedidoPiscinasGuardado, CortePiscinas>>[2];
const base = '/api/piscinas';

export function crearFlujoPiscinas({ ajustes, oda, tecnicos, otroProducto, reservaActiva, ...servicios }:
  Pick<Dependencias, 'tecnicos' | 'otroProducto' | 'coordina' | 'stockLona' | 'presentacionesPdf'> & {
    ajustes: () => Promise<Ajustes>; oda: OdaMinimo; reservaActiva: boolean;
  }) {
  const carpetaPedidos = crearCarpetaPedidos(productoPiscinas.tipo, ajustes);
  const almacen = crearAlmacenPedidos<PedidoPiscinasGuardado>({
    carpeta: carpetaPedidos, tipo: productoPiscinas.tipo, nombre: 'piscinas',
    sinCarpeta: 'Falta la carpeta interna de remolques en Configuración: los pedidos de piscinas se guardan en su subcarpeta «piscinas».',
  });
  const confirmaciones = crearAlmacenConfirmaciones({ carpeta: async () => {
    const carpeta = await carpetaPedidos();
    return carpeta ? path.join(carpeta, 'cortes-confirmados') : '';
  } });
  const borradores = crearServicioBorradores(productoPiscinas, {
    carpeta: async () => (await ajustes()).draftsDirectory || '', tecnicos,
    existePedido: async codigo => Boolean(await almacen.obtener(codigo) || await otroProducto(codigo)),
  });
  const pedidos = crearServicioPedidos(productoPiscinas, {
    ...servicios, ajustes, tecnicos, otroProducto, almacen, carpetaPedidos, confirmaciones, borradores,
    plano: crearPlano(productoPiscinas, { ajustes, oda }), avisarCambiosManualesDwg: true,
    pasosFinales: async (pedido, entrada) => [pasoReserva(pedido, { activa: reservaActiva,
      carpeta: (await ajustes()).rpsUploadDirectory ?? '', confirmOverwrite: entrada.confirmReservaOverwrite === true })],
  });

  function registrar(app: AppExpressMinima, { rutaRemolques, sinOfsEnReservas }: Pick<Rutas, 'rutaRemolques' | 'sinOfsEnReservas'>) {
    registrarRutasPedidos(app, base, { pedidos, ajustes, rutaRemolques, sinOfsEnReservas });
    registrarRutasExtra(app, base, productoPiscinas, {
      pedidos, borradores, ajustes, oda, confirmaciones, rutaRemolques, obtenerPedidoOptional: codigo => almacen.obtener(codigo),
    });
    registrarRutasSalida(app, base, pedidos, rutaRemolques);
  }
  return { almacen, pedidos, borradores, registrar };
}
