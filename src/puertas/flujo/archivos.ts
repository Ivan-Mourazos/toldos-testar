import { crearPlano } from '../../flujoPedidos/archivos.ts';
import { productoPuertas } from './producto.ts';
import type { PlanoPuertas } from './servicio.ts';

export function crearPlanoPuertas(deps: Parameters<typeof crearPlano>[1]): PlanoPuertas {
  return crearPlano(productoPuertas, deps);
}
