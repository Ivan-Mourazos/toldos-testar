import type { ProductoFlujo } from '../../flujoPedidos/producto.ts';
import { elementosAprobacion } from '../../flujoPedidos/pedido.ts';
import { colorOpcionesDxf } from '../../puertas/opcionesRestos.ts';
import { normalizeOf } from '../../reviewRules.js';
import { calcularPiscina } from '../calcular.ts';
import { generarCortePiscinas, type CortePiscinas } from '../corte.ts';
import { leerPedidoPiscinas } from '../pedido.ts';
import { escribirPlanoPiscinas } from '../plano.ts';
import { materialesAReservar } from './reserva.ts';
import { TIPO_PEDIDO_PISCINAS, type PedidoPiscinasGuardado } from './tipos.ts';

const modelo = 'Lona Piscina';

export const productoPiscinas: ProductoFlujo<PedidoPiscinasGuardado, CortePiscinas, CortePiscinas['lonas']> = {
  tipo: TIPO_PEDIDO_PISCINAS,
  tipoPlano: 'plano-piscinas',
  textos: { deProducto: 'de piscinas', revisa: 'las piscinas' },
  nombres: () => ({ one: 'lona piscina', many: 'lonas piscina', femenino: true, none: 'El pedido no tiene lonas de piscina.' }),
  modelo: () => modelo,
  resumenElementos(pedido) {
    const elementos = elementosAprobacion(pedido);
    return pedido.elementos.map(({ input }, i) => {
      const notes = calcularPiscina(input).avisos.filter(a => a.nivel === 'error').map(a => a.texto);
      return { ...elementos[i], model: modelo, state: notes.length ? 'error' : 'ok', notes };
    });
  },
  leer: leerPedidoPiscinas,
  calcular: generarCortePiscinas,
  escribirPlano: escribirPlanoPiscinas,
  colorOpcionesDxf,
  resultados: corte => corte.lonas,
  materiales: (_, pedido) => pedido.elementos.flatMap(({ input }) =>
    materialesAReservar(input).filter(m => m.codigo).map(({ codigo, cantidad, unidad }) =>
      ({ of: normalizeOf(input.of), codigo, cantidad, unidad }))),
  // El plano puede enseñar dos repartos. Solo se corta el elegido o, por defecto, el que menos gasta.
  lineasLona({ lonas }, ofs) {
    const seleccionadas = new Set(ofs);
    return lonas.flatMap(({ of, lona, calculo }) => {
      const numero = normalizeOf(of);
      const codigo = lona.codigo.trim().toUpperCase();
      if (!seleccionadas.has(numero) || !codigo || !calculo.reparto) return [];
      return [{ ofs: [numero], codigo, descripcion: lona.nombre, ml: calculo.reparto.largoRollo / 100, origen: 'corte' as const }];
    });
  },
  // En la ficha ya se elige el artículo concreto de la lona.
  lonasPorElegir: () => [],
};
