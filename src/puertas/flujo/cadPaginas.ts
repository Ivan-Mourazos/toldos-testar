import { crearServicioCadPaginas } from '../../flujoPedidos/cadPaginas.ts';
import type { PedidoPuertasGuardado } from './tipos.ts';

export { crearServicioCadPaginasFlujo } from '../../flujoPedidos/cadPaginas.ts';

export function crearServicioCadPaginasPuertas(deps: Parameters<typeof crearServicioCadPaginas<PedidoPuertasGuardado>>[1]) {
  return crearServicioCadPaginas('plano-puertas', deps);
}
