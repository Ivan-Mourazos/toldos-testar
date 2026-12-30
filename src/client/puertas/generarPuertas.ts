import { generationBlock, isPendingGeneration } from '../../reviewRules.js';
import { pedidoEntrega } from '../../entregas.js';
import { aprobacionToldos } from '../../toldosEditable.js';
import { elementosAprobacion } from '../../flujoPedidos/pedido.ts';
import type { PedidoFlujo } from '../../flujoPedidos/producto.ts';
import { nombresElementosPuertas } from '../../puertas/flujo/pedido.ts';
import type { PedidoPuertasGuardado } from '../../puertas/flujo/tipos.ts';
import type { PedidoPuertas } from '../../puertas/tipos.ts';
import type { CoordinaStatus } from '../types';

type NombresElementos = { one: string; many: string; none: string; femenino: boolean };
type PedidoConOfs =
  | Pick<PedidoPuertasGuardado, 'status' | 'summary' | 'elementos'>
  | Pick<PedidoFlujo<'piscinas' | 'bolsas'>, 'status' | 'summary' | 'elementos'>;

/** Generar archivos solo depende del estado del pedido y de todas sus OF en CoordinaOT. */
export function estadoGenerarPuertas(
  pedido: PedidoConOfs,
  _usuario: string,
  estado: CoordinaStatus | null,
  nombres?: NombresElementos,
): { allowed: boolean; note: string } {
  if (!isPendingGeneration(pedido.status)) return { allowed: false, note: '' };
  if (!estado) return { allowed: false, note: 'Comprobando la aprobación en CoordinaOT…' };
  const bloqueo = generationBlock(
    elementosAprobacion(pedidoEntrega(pedido)),
    aprobacionToldos(estado),
    nombres ?? nombresElementosPuertas(pedido as Pick<PedidoPuertas, 'elementos'>),
  );
  return bloqueo ? { allowed: false, note: bloqueo } : { allowed: true, note: '' };
}
