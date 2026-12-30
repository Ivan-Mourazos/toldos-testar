import type { PedidoFlujo } from '../../flujoPedidos/producto.ts';
import type { ClienteRpsPedido } from '../../remolques/flujo/tipos.ts';
import type { FichaBolsa, LonaBolsa, PedidoBolsas } from '../ficha.ts';
import type { AvisoBolsa } from '../revisar.ts';
import type { BolsasRps } from '../rps.ts';

// Contrato entre el servidor y la pantalla de Bolsas. Las rutas de pedidos, borradores y corte son las de los demás productos.

export const TIPO_PEDIDO_BOLSAS = 'bolsas';

export type PedidoBolsasGuardado = PedidoFlujo<'bolsas', FichaBolsa>;
export type ResumenPedidoBolsas = Omit<PedidoBolsasGuardado, 'elementos'>;

export interface CabeceraBolsasPedido { cliente: string; fecha: string; clienteRps?: ClienteRpsPedido }

/** GET /api/bolsas/rps-pedido?numero=AR… */
export interface RespuestaPedidoRpsBolsas {
  pedido: ({ numero: string; fecha: string; cliente: ClienteRpsPedido | null } & BolsasRps) | null;
}

/** GET /api/bolsas/lonas */
export interface RespuestaLonasBolsa { lonas: LonaBolsa[] }

/** POST /api/bolsas/vista */
export interface EntradaVistaBolsas { pedido: PedidoBolsas; cabecera: CabeceraBolsasPedido; tecnico: string }
export interface VistaRollo {
  titulo: string;
  /** En metros. */
  ancho: number;
  largo: number;
  /** Trazos SVG en cm, con el origen arriba a la izquierda. */
  corte: string;
  marcas: string;
  /** De qué bolsa es cada pieza, y lo más alta que cabe la letra en ella; vacío si solo hay una. */
  letras: { letra: string; x: number; y: number; alto: number }[];
}
export interface RespuestaVistaBolsas {
  /** La hoja del DWG de cada bolsa que se puede dibujar, en SVG y en el orden del pedido. */
  hojas: { id: string; svg: string }[];
  avisos: AvisoBolsa[];
  rollos: VistaRollo[];
}
