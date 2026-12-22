import { crearServicioPedidos, type DependenciasPedidos, type Plano } from '../../flujoPedidos/servicio.ts';
import type { PedidoPuertasGuardado } from './tipos.ts';
import { productoPuertas } from './producto.ts';

export type { ConfirmacionesCorte } from '../../flujoPedidos/servicio.ts';
export type PlanoPuertas = Plano<PedidoPuertasGuardado>;
export type DependenciasPedidosPuertas = DependenciasPedidos<PedidoPuertasGuardado>;

export function crearServicioPedidosPuertas(deps: DependenciasPedidosPuertas) {
  return crearServicioPedidos(productoPuertas, deps);
}
