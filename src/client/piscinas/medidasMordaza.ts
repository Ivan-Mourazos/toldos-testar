import { formatearNumeroEs } from '../remolques/numeroEs';

/**
 * Las medidas de un lado tal como vienen en la hoja: «75 - 148 - 215». Vale cualquier separador. La coma es decimal
 * con una o dos cifras detrás («75,5»); si no, separa («75,148,215»).
 */
export const leerMedidas = (texto: string): number[] =>
  (texto.match(/\d+(?:[.,]\d{1,2}(?!\d))?/g) ?? []).map(n => Number(n.replace(',', '.')));

export const escribirMedidas = (medidas: number[]) => medidas.map(formatearNumeroEs).join(' - ');
