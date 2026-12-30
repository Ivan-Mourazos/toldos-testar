// Las listas de Pedidos mandaban cada pedido casi entero (entregas con su copia de los datos, DXF enviados…): con los
// pedidos de 2026 eran 48 MB cada vez que se abría la web (medido el 30/12/2026). Aquí se deja lo que enseñan la bandeja,
// el historial y el buscador de la cabecera; el resto se lee al abrir el pedido.
export const CAMPOS_FILA = [
  'kind', 'orderCode', 'numeroPedido', 'status', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
  'reviewedAt', 'reviewedBy', 'reviewNote', 'summary', 'ofsEntregaActual', 'entregaActual',
  'clienteRps', 'terminadoSinGenerar', 'corteNoRegenerado', 'corteSimulado', 'corteLonaEstado',
] as const;

export type FilaPedidos<T> = Pick<T, Extract<keyof T, typeof CAMPOS_FILA[number]>>;

/** El pedido con solo lo que se ve en una lista. */
export function filaPedidos<T extends object>(pedido: T): FilaPedidos<T> {
  return Object.fromEntries(CAMPOS_FILA.filter((campo) => campo in pedido)
    .map((campo) => [campo, pedido[campo as keyof T]])) as FilaPedidos<T>;
}
