import type { Producto, ResumenPedido } from './remolques/SelectorProducto';

export type PedidoSinTerminar = { producto: Producto; nombre: string; titulo: string; detalle: string };

const productos: [Producto, string, string, string][] = [
  ['toldos', 'Toldos', 'toldo', 'toldos'],
  ['remolques', 'Remolques', 'elemento', 'elementos'],
  ['puertas', 'Puertas', 'elemento', 'elementos'],
  ['cortinas', 'Cortinas', 'lona', 'lonas'],
  ['systemdock', 'System Dock', 'lona', 'lonas'],
  ['piscinas', 'Piscinas', 'lona', 'lonas'],
  ['bolsas', 'Bolsas de elevación', 'línea', 'líneas'],
];

/** Una fila por producto con algo dentro; el que está vacío no sale. */
export function pedidosSinTerminar(pedidos: Partial<Record<Producto, ResumenPedido>>, embudos = false): PedidoSinTerminar[] {
  return productos.flatMap(([producto, nombreProducto, uno, varios]) => {
    const pedido = pedidos[producto];
    const numero = pedido?.numero.trim() ?? '';
    const cliente = pedido?.cliente?.trim() ?? '';
    if (!pedido || !(numero || cliente || pedido.elementos)) return [];
    const sonEmbudos = producto === 'toldos' && embudos;
    const nombre = sonEmbudos ? 'Embudos' : nombreProducto;
    const unidad = sonEmbudos ? (pedido.elementos === 1 ? 'embudo' : 'embudos') : pedido.elementos === 1 ? uno : varios;
    return [{ producto, nombre, titulo: numero || 'Sin número',
      detalle: [nombre, pedido.elementos ? `${pedido.elementos} ${unidad}` : '', cliente].filter(Boolean).join(' · ') }];
  });
}
