import { materialesPuertas } from '../../materialesEntrega.js';
import { uniqueOfs } from '../../reviewRules.js';
import { lineasLonaPuertas, lonasPorElegirPuertas } from '../../stockLona.js';
import type { ProductoFlujo } from '../../flujoPedidos/producto.ts';
import { generarCortePuertas } from '../corte.ts';
import { colorOpcionesDxf } from '../opcionesRestos.ts';
import { leerPedidoPuertas } from '../pedido.ts';
import { escribirPlanoPuertas } from '../plano.ts';
import { elementosAprobacion, reglasPuertas } from './pedido.ts';
import type { PedidoPuertasGuardado } from './tipos.ts';

type Corte = ReturnType<typeof generarCortePuertas>;

export const productoPuertas: ProductoFlujo<PedidoPuertasGuardado, Corte, Corte['resultados']> = {
  ...reglasPuertas,
  tipoPlano: 'plano-puertas',
  leer: leerPedidoPuertas,
  calcular: generarCortePuertas,
  escribirPlano: escribirPlanoPuertas,
  resultados: corte => corte.resultados,
  materiales: corte => materialesPuertas(corte.resultados),
  lineasLona: lineasLonaPuertas,
  lonasPorElegir: lonasPorElegirPuertas,
  colorOpcionesDxf,
  // Los tramos de una puerta Araujo pueden llevar su propia OF dentro de la entrega.
  ofsStock(pedido) {
    return uniqueOfs([...elementosAprobacion(pedido),
      ...pedido.elementos.flatMap(e => (e.input.araujo?.tramos ?? []).map(t => ({ letter: '', of: t.of ?? '' })))]);
  },
};
