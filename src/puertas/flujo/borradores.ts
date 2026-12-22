import { crearServicioBorradores, type Borrador } from '../../flujoPedidos/borradores.ts';
import { reglasPuertas } from './pedido.ts';
import type { PedidoPuertasGuardado } from './tipos.ts';
import type { PedidoPuertas } from '../tipos.ts';

export type BorradorPuertas = Borrador<PedidoPuertasGuardado> & { contenido: { pedido: PedidoPuertas } };
export type ResumenBorradorPuertas = Omit<BorradorPuertas, 'contenido'>;

export function crearServicioBorradoresPuertas(deps: Parameters<typeof crearServicioBorradores>[1]) {
  return crearServicioBorradores<PedidoPuertasGuardado>(reglasPuertas, deps);
}
