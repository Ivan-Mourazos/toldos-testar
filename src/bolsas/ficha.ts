import { awningLetter } from '../domain/awningCompleteness.js';
import type { Patron } from './tipos.ts';

export interface LonaBolsa { codigo: string; nombre: string }
/** Una línea del pedido: tantas bolsas iguales, con su OF. */
export interface FichaBolsa {
  of: string;
  /** El código del artículo en RPS: de él salen el modelo y las medidas. */
  articulo: string;
  cantidad: number;
  /** Uno para todo el pedido; se guarda en cada línea porque los pedidos solo guardan sus líneas. */
  patron: Patron;
  lona: LonaBolsa;
}
export interface PedidoBolsas { schemaVersion: 1; kind: 'bolsas'; orderCode: string; elementos: { id: string; input: FichaBolsa }[] }

/** Tope para que una cantidad equivocada no deje al servidor calculando sin fin. */
export const MAXIMO_BOLSAS = 200;

const esObjeto = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

export function leerPedidoBolsas(valor: unknown): PedidoBolsas {
  if (!esObjeto(valor) || valor.kind !== 'bolsas' || valor.schemaVersion !== 1 || typeof valor.orderCode !== 'string'
    || !Array.isArray(valor.elementos) || !valor.elementos.length) throw new Error('Revisa el pedido de bolsas. El formato no es válido o faltan las bolsas.');
  const ids = new Set<string>();
  const elementos = valor.elementos.map((e: unknown, i): PedidoBolsas['elementos'][number] => {
    const error = (campo: string): never => { throw new Error(`Bolsa ${awningLetter(i)}: revisa ${campo}.`); };
    if (!esObjeto(e) || !esObjeto(e.input)) return error('la ficha');
    const { id, input: { of, articulo, cantidad, patron, lona } } = e;
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) return error('el identificador');
    ids.add(id);
    if (typeof of !== 'string') return error('la OF');
    if (typeof articulo !== 'string') return error('el modelo y la medida');
    if (typeof cantidad !== 'number' || !Number.isInteger(cantidad) || cantidad < 1) return error('la cantidad');
    if (patron !== 'normal' && patron !== 'reforzado') return error('el patrón');
    if (!esObjeto(lona) || typeof lona.codigo !== 'string' || typeof lona.nombre !== 'string') return error('la lona');
    return { id, input: { of, articulo, cantidad, patron, lona: { codigo: lona.codigo, nombre: lona.nombre } } };
  });
  if (elementos.reduce((n, e) => n + e.input.cantidad, 0) > MAXIMO_BOLSAS) throw new Error(`El pedido tiene más de ${MAXIMO_BOLSAS} bolsas. Revisa las cantidades o repártelas en dos pedidos.`);
  return { schemaVersion: 1, kind: 'bolsas', orderCode: valor.orderCode, elementos };
}
