import type { ClienteRpsPedido } from '../../remolques/flujo/tipos.ts';
import type { PedidoPuertasGuardado } from '../../puertas/flujo/tipos.ts';
import type { AvisoPiscina, FichaPiscina, MaterialPiscina, PedidoPiscinas, RepartoPanos } from '../tipos.ts';

// Contrato entre el servidor y la pantalla de Piscinas (plan del 22/12/2026). Las rutas de pedidos, borradores y corte son las
// de /api/puertas con /api/piscinas y las mismas respuestas.

export const TIPO_PEDIDO_PISCINAS = 'piscinas';

/** Un pedido guardado: como el de puertas, con fichas de piscina. */
export interface PedidoPiscinasGuardado extends Omit<PedidoPuertasGuardado, 'kind' | 'elementos'> {
  kind: typeof TIPO_PEDIDO_PISCINAS;
  elementos: PedidoPiscinas['elementos'];
}
export type ResumenPedidoPiscinas = Omit<PedidoPiscinasGuardado, 'elementos'>;

export interface CabeceraPiscinas { cliente: string; fecha: string; clienteRps?: ClienteRpsPedido }

/** GET /api/piscinas/rps-pedido?numero=AR… */
export interface RespuestaPedidoRpsPiscinas {
  /** `textos`: lo que dice el pedido de cada lona, para leerlo junto a la ficha; no va al plano. */
  pedido: { numero: string; fecha: string; cliente: ClienteRpsPedido | null; lonas: FichaPiscina[]; textos: string[]; avisos: string[] } | null;
}

/** GET /api/piscinas/lonas */
export interface LonaPiscinaDisponible { codigo: string; nombre: string; rollo: number }
export interface RespuestaLonasPiscina { lonas: LonaPiscinaDisponible[] }

/** POST /api/piscinas/vista */
export interface EntradaVistaPiscinas { pedido: PedidoPiscinas; cabecera: CabeceraPiscinas; tecnico: string }
export interface VistaLonaPiscina {
  id: string;
  letra: string;
  avisos: AvisoPiscina[];
  /** Los propuestos, primero el que menos lona gasta; `ml` en metros de rollo. */
  repartos: { id: RepartoPanos['id']; nombre: string; ml: number; panos: number }[];
  /** Cantidades calculadas, sin las corregidas a mano. */
  materiales: MaterialPiscina[];
  /** Mordazas intermedias que lleva cada lado; vacío con goma. */
  intermedias: number[];
  /** Largo de cada lado de la lona hecha, en cm. */
  lados: number[];
}
export interface RespuestaVistaPiscinas {
  /** La hoja del DWG de cada lona, en SVG, en el orden del pedido. Vacía mientras falten medidas. */
  hojas: { id: string; svg: string }[];
  lonas: VistaLonaPiscina[];
}
