import { awningLetter } from '../domain/awningCompleteness.js';
import { normalizeOf } from '../reviewRules.js';
import { corteBolsas } from './corteGuardado.ts';
import type { LonaBolsa, PedidoBolsas } from './ficha.ts';
import { CORDURA } from './lonas.ts';
import type { CortePedido } from './pedido.ts';
import type { LineaPlano } from './plano.ts';
import { revisarBolsa, sinOf, type AvisoBolsa } from './revisar.ts';

export { nuevaBolsa } from './revisar.ts';

export interface CalculoBolsas {
  /** Las bolsas que se pueden dibujar, en el orden del pedido, y de qué elemento es cada una. */
  lineas: LineaPlano[];
  ids: string[];
  avisos: AvisoBolsa[];
  sinOf: string[];
  corte: CortePedido | null;
  cortes: CortePedido['rollos'];
  /** Lo que se gasta de cada rollo, con su artículo de RPS y las OF que cortan de él. */
  gasto: { codigo: string; nombre: string; ofs: string[]; ml: number }[];
  archivo: { nombre: string; dxf: string } | null;
}

/** Las líneas que se cortan: las que tienen medida conocida y lona. */
export function lineasBolsas(pedido: Pick<PedidoBolsas, 'elementos'>) {
  const revisadas = pedido.elementos.map(({ id, input }, i) => ({ id, input, letra: awningLetter(i), ...revisarBolsa(input, awningLetter(i)) }));
  const buenas = revisadas.filter(r => r.referencia && r.input.lona.codigo.trim());
  return { avisos: revisadas.flatMap(r => r.avisos), ids: buenas.map(r => r.id), lonas: buenas.map((r): LonaBolsa => r.input.lona),
    lineas: buenas.map((r): LineaPlano => ({ referencia: r.referencia!, patron: r.input.patron, cantidad: r.input.cantidad, color: r.input.lona.nombre, of: r.input.of.trim(),
      ...(revisadas.length > 1 && { letra: r.letra }) })) };
}

export function calcularBolsas(pedido: PedidoBolsas): CalculoBolsas {
  const { lineas, ids, avisos, lonas } = lineasBolsas(pedido), faltan = pedido.elementos.filter(e => sinOf(e.input)).map(e => e.id);
  const corte = lineas.length ? corteBolsas(lineas) : null;
  const completo = pedido.orderCode.trim() && corte && lineas.length === pedido.elementos.length && !faltan.length && !avisos.some(a => a.nivel === 'error');
  const cortes = corte?.rollos ?? [];
  const gasto = cortes.map(({ tela, deLinea, largo }) => {
    const suyas = [...new Set(deLinea)], { codigo, nombre } = tela === 'cordura' ? CORDURA : lonas[suyas[0]];
    return { codigo, nombre, ofs: [...new Set(suyas.map(i => normalizeOf(lineas[i].of)))].filter(Boolean), ml: Math.ceil(largo / 10) / 100 };
  });
  return { lineas, ids, avisos, sinOf: faltan, corte, cortes, gasto, archivo: completo ? { nombre: pedido.orderCode, dxf: corte.dxf } : null };
}
