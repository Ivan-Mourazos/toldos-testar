import { awningLetter } from '../../domain/awningCompleteness.js';
import { elementosAprobacion } from '../../flujoPedidos/pedido.ts';
import type { ProductoFlujo } from '../../flujoPedidos/producto.ts';
import { calcularBolsas, type CalculoBolsas } from '../calculo.ts';
import { leerPedidoBolsas } from '../ficha.ts';
import { escribirPlanoBolsas } from '../plano.ts';
import { revisarBolsa } from '../revisar.ts';
import { TIPO_PEDIDO_BOLSAS, type PedidoBolsasGuardado } from './tipos.ts';

const modelo = 'Bolsa de elevación';

export const productoBolsas: ProductoFlujo<PedidoBolsasGuardado, CalculoBolsas, CalculoBolsas['cortes']> = {
  tipo: TIPO_PEDIDO_BOLSAS,
  tipoPlano: 'plano-bolsas',
  textos: { deProducto: 'de bolsas', revisa: 'las bolsas' },
  nombres: () => ({ one: 'bolsa', many: 'bolsas', femenino: true, none: 'El pedido no tiene bolsas de elevación.' }),
  modelo: () => modelo,
  resumenElementos(pedido) {
    const elementos = elementosAprobacion(pedido);
    return pedido.elementos.map(({ input }, i) => {
      const notes = revisarBolsa(input, awningLetter(i)).avisos.filter(a => a.nivel === 'error').map(a => a.texto);
      return { ...elementos[i], model: modelo, state: notes.length ? 'error' : 'ok', notes };
    });
  },
  leer: leerPedidoBolsas,
  calcular: calcularBolsas,
  escribirPlano({ pedido, calculado, cabecera }) {
    const { lineas, corte } = calculado ?? calcularBolsas(pedido);
    if (!corte) throw new Error('El pedido no tiene ninguna bolsa que se pueda dibujar.');
    return escribirPlanoBolsas(lineas, corte, { pedido: pedido.orderCode, ...cabecera });
  },
  resultados: calculado => calculado.cortes,
  // La lona es del rollo del pedido entero: no hay metros por OF que reservar.
  materiales: () => [],
  lineasLona({ gasto }, ofs) {
    const seleccionadas = new Set(ofs);
    return gasto.filter(g => g.ofs.some(of => seleccionadas.has(of)))
      .map(({ codigo, nombre, ofs: suyas, ml }) => ({ ofs: suyas, codigo, descripcion: nombre, ml, origen: 'corte' as const }));
  },
  // En la ficha ya se elige el artículo concreto de la lona.
  lonasPorElegir: () => [],
};
