import type { Patron } from './tipos.ts';

/** Iván, 30/12/2026: el reforzado se hizo solo para EROM y Acciona, y hay que verificarlo con el pedido. Acciona numera
 * sus pedidos con 310 y siete cifras más, también cuando el cliente es otro (Mantewind). */
export function patronDePedido({ cliente, textos }: { cliente: string; textos: string[] }): { patron: Patron; motivo: string } {
  const numero = /(?<!\w)310\d{7}(?!\w)/.exec(textos.join('\n'))?.[0];
  if (numero) return { patron: 'reforzado', motivo: `Pedido de Acciona nº ${numero}` };
  const conocido = /\b(EROM|ACCIONA)\b/i.exec(cliente)?.[1].toUpperCase();
  if (conocido) return { patron: 'reforzado', motivo: `Cliente ${conocido === 'EROM' ? 'EROM' : 'Acciona'}` };
  return { patron: 'normal', motivo: 'No es un pedido de EROM ni de Acciona' };
}
