import type { Referencia } from './tipos.ts';

/** Código del artículo en RPS. Algunos se quedaron sin la «M» final por el largo del campo. */
export function leerReferencia(codigo: string): Referencia | null {
  const c = codigo.trim().toUpperCase();
  const rectangular = /^(BR[24])(\d{2})X(\d{2}(?:,5)?):(\d{2,3})CM$/.exec(c);
  if (rectangular) return { modelo: rectangular[1] as 'BR2' | 'BR4', largo: +rectangular[2], ancho: +rectangular[3].replace(',', '.'), alto: +rectangular[4] };
  const redonda = /^(CAC|BN)(\d{2})CM(\d{2,3})CM?$/.exec(c);
  return redonda ? { modelo: redonda[1] as 'CAC' | 'BN', diametro: +redonda[2], alto: +redonda[3] } : null;
}

/** El mismo nombre que llevan los ficheros de la máquina. */
export const nombreReferencia = (r: Referencia) => 'largo' in r
  ? `${r.modelo}-${r.largo}X${String(r.ancho).replace('.', ',')}H${r.alto}` : `${r.modelo}${r.diametro}H${r.alto}`;

/** El artículo de RPS de una referencia: lo contrario de `leerReferencia`. */
export const codigoArticulo = (r: Referencia) => 'largo' in r
  ? `${r.modelo}${r.largo}X${String(r.ancho).replace('.', ',')}:${r.alto}CM` : `${r.modelo}${r.diametro}CM${r.alto}CM`;

const cm = (n: number) => n.toLocaleString('es-ES');
export const textoMedida = (r: Referencia) => 'largo' in r ? `${cm(r.largo)} × ${cm(r.ancho)} × ${cm(r.alto)}` : `Ø${r.diametro} × ${r.alto}`;
