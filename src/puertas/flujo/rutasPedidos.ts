import { crearCarpetaPedidos, registrarRutasExtra, registrarRutasPedidos, registrarRutasSalida, type AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import { productoPuertas } from './producto.ts';
import { SUBCARPETA_PUERTAS, type PedidoPuertasGuardado } from './tipos.ts';

export type { AppExpressMinima };
const base = '/api/puertas';
type Corte = ReturnType<typeof productoPuertas.calcular>;
type Extras = Parameters<typeof registrarRutasExtra<PedidoPuertasGuardado, Corte>>[3];

export function crearCarpetaPedidosPuertas(ajustes: Parameters<typeof crearCarpetaPedidos>[1]) {
  return crearCarpetaPedidos(SUBCARPETA_PUERTAS, ajustes);
}

export function registrarRutasExtraPuertas(app: AppExpressMinima, deps: Omit<Extras, 'pedidos' | 'borradores'> & {
  pedidosPuertas: Extras['pedidos'];
  borradoresPuertas: Extras['borradores'];
}) {
  return registrarRutasExtra(app, base, productoPuertas, { ...deps, pedidos: deps.pedidosPuertas, borradores: deps.borradoresPuertas });
}

export function registrarRutasPedidosPuertas(app: AppExpressMinima, deps: Parameters<typeof registrarRutasPedidos<PedidoPuertasGuardado, Corte>>[2]) {
  registrarRutasPedidos(app, base, deps);
}

export function registrarRutasSalidaPuertas(app: AppExpressMinima, pedidos: Extras['pedidos'], rutaRemolques: Extras['rutaRemolques']) {
  registrarRutasSalida(app, base, pedidos, rutaRemolques);
}
