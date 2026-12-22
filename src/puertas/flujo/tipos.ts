import type { PedidoFlujo, FicheroPlano, Produccion } from '../../flujoPedidos/producto.ts';
import type { Puerta } from '../tipos.ts';

export const TIPO_PEDIDO_PUERTAS = "puertas";
export const SUBCARPETA_PUERTAS = "puertas";

export type {
  Cabecera as CabeceraPuertas, EstadoPedido as EstadoPedidoPuertas, EdicionPedido as EdicionPedidoPuertas,
  TerminadoSinGenerar as TerminadoSinGenerarPuertas, CorteConfirmado,
} from '../../flujoPedidos/producto.ts';

export type FicheroPlanoPuertas = FicheroPlano<'puertas'>;
export type ProduccionPuertas = Produccion<'puertas'>;
export type PedidoPuertasGuardado = PedidoFlujo<'puertas', Puerta>;
export type ResumenPedidoPuertas = Omit<PedidoPuertasGuardado, "elementos">;
