import { roundFabricMeters } from '../../domain/reservationFabrics.js';
import { normalizeReservation } from '../../domain/validation.js';
import { calcularPiscina } from '../calcular.ts';
import { materialesPiscina } from '../materiales.ts';
import type { FichaPiscina, MaterialPiscina, PedidoPiscinas } from '../tipos.ts';

export interface ReservaPiscinas {
  /** Un bloque por OF, listo para buildOfWorkbook, el XLS que importa RPS en toldos. */
  ofs: { of: string; materials: { code: string; description: string; quantity: number }[] }[];
  /** Lo que aún no tiene artículo en RPS: hay que reservarlo a mano. */
  aMano: { of: string; nombre: string; cantidad: number; unidad: MaterialPiscina['unidad'] }[];
}

/** Los materiales de una lona con las cantidades corregidas a mano; a cero, no se reserva. */
export function materialesAReservar(ficha: FichaPiscina): MaterialPiscina[] {
  return materialesPiscina(ficha, calcularPiscina(ficha))
    .map(m => ({ ...m, cantidad: m.codigo && ficha.materialesAMano && Object.hasOwn(ficha.materialesAMano, m.codigo) ? ficha.materialesAMano[m.codigo] : m.cantidad }))
    .filter(m => m.cantidad > 0);
}

/**
 * La reserva del pedido, sin consultar ni escribir en RPS. Dos lonas con la misma OF suman. La lona sube al medio metro, como en
 * toldos: normalizeReservation solo lo hace con las del catálogo de toldos, y ahí faltan varias de piscina (RECOVEAZCLP300, POOL…).
 */
export function reservaPiscinas(pedido: Pick<PedidoPiscinas, 'orderCode' | 'elementos'>): ReservaPiscinas {
  const porLona = pedido.elementos.map(({ input }) => ({ of: input.of.trim(), materiales: materialesAReservar(input) }));
  const conCodigo = porLona.map(({ of, materiales }) => ({ of,
    materials: materiales.filter(m => m.codigo).map(m => ({ code: m.codigo, description: m.nombre, quantity: m.cantidad })) })).filter(b => b.materials.length);
  const ofs = conCodigo.length ? normalizeReservation({ orderCode: pedido.orderCode, ofs: conCodigo }).ofs : [];
  const lonas = new Set(pedido.elementos.map(({ input }) => input.lona.codigo.trim().toUpperCase()));
  return {
    ofs: ofs.map(({ of, materials }) => ({ of,
      materials: materials.map(m => lonas.has(m.code.toUpperCase()) ? { ...m, quantity: roundFabricMeters(m.quantity) } : m) })),
    aMano: porLona.flatMap(({ of, materiales }) => materiales.filter(m => !m.codigo).map(({ nombre, cantidad, unidad }) => ({ of, nombre, cantidad, unidad }))),
  };
}
