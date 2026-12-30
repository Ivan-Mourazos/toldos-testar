import type { LineaBolsas } from './pedido.ts';
import { piezasBolsa } from './piezas.ts';
import { notasCuatroAsas } from './planteamientoCuatroAsas.ts';

/** Lo que se pide o se prepara fuera del corte. */
export function herrajesBolsa({ referencia, patron }: Pick<LineaBolsas, 'referencia' | 'patron'>): string[] {
  const { herrajes: h } = piezasBolsa(referencia, patron);
  return [`BASE MADERA ${h.tablero} CM`, ...(h.aro ? [`ARO ${h.aro} CM`] : []), ...(h.anillas ? [`${h.anillas} ANILLAS`] : []),
    ...(h.bolsillo ? [`BOLSILLO TRANSPARENTE DE ${h.bolsillo} CM,`, 'ABIERTO POR UN LADO'] : []),
    ...(referencia.modelo === 'BR4' ? notasCuatroAsas(referencia) : []),
    // Lo que rotula la oficina en cada borde de las BR2.
    ...(referencia.modelo === 'BR2' ? ['COSTURAS: ENFUNDAR COSIDO (1,5)', 'BOCAS: B.N. (5) · FUNDA: SOLDAR 1 CM'] : [])].map(v => v.replace('Ø', '%%C'));
}
