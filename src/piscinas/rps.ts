import { nuevaPiscina } from './pedido.ts';
import type { FichaPiscina } from './tipos.ts';

export interface LineaRpsPiscina { articulo: string; cantidad: number; descripcion: string; comentario: string; of: string }

const ARTICULOS = /^PISCINARECO(VER|RD)$/i;
const MAXIMO_LONAS = 10;
const N = String.raw`(\d+(?:[.,]\d+)*)`;
// «735 CM X 384 CM», «957 X 457 CM», «640 CMX 403 CM», «905X440 CM». Con «1003/1006,5 CM X 392/390 CM» no hay un par: es irregular.
const PAR = new RegExp(String.raw`(?<![\d/.,])${N}\s*(CM|M|METROS)?\s*X\s*${N}(?![\d/.,]*/)\s*(CM|METROS|M)?\b`, 'gi');

export const esLineaPiscina = (articulo: string) => ARTICULOS.test(articulo.trim());

/** En cm; null si no es una medida de piscina creíble. */
function medida(texto: string, unidad: string) {
  const valor = Number(texto.replace(',', '.')) * (/^M/i.test(unidad) ? 100 : 1);
  return valor >= 100 && valor <= 6000 ? Math.round(valor * 10) / 10 : null;
}

/** El único par de medidas del texto, o null si no hay ninguno, hay varios o la forma no es un rectángulo. */
function rectangulo(texto: string): { largo: number; ancho: number } | null {
  const pares = [...texto.matchAll(PAR)];
  if (pares.length !== 1 || /DI[AÁ]METRO/i.test(texto)) return null;
  const [, a, ua, b, ub] = pares[0], unidad = ub ?? ua ?? 'CM';
  const [x, y] = [medida(a, ua ?? unidad), medida(b, unidad)];
  return x && y ? { largo: Math.max(x, y), ancho: Math.min(x, y) } : null;
}

/**
 * Las lonas de piscina de un pedido de RPS. Las medidas del texto son las de la lona hecha (AR.26.05269, 05434 y 03912); solo se
 * proponen si no dejan duda, y siempre manda la hoja del pedido.
 */
export function piscinasDesdeRps(lineas: LineaRpsPiscina[]): { lonas: FichaPiscina[]; textos: string[]; avisos: string[] } {
  const lonas: FichaPiscina[] = [], textos: string[] = [], avisos: string[] = [];
  for (const linea of lineas.filter(l => esLineaPiscina(l.articulo))) {
    const texto = linea.comentario.replace(/\s+/g, ' ').trim() || linea.descripcion.trim(), of = linea.of.trim();
    const medidas = rectangulo(texto), base = nuevaPiscina(), donde = of ? `OF ${of}` : 'Lona sin OF';
    const ficha: FichaPiscina = { ...base, of, ...(medidas ? { medidasSon: 'hecha', forma: { tipo: 'rectangulo', ...medidas } } : {}),
      amarre: base.amarre.tipo === 'mordaza' && /INOX/i.test(texto) ? { ...base.amarre, inox: true } : base.amarre };
    avisos.push(medidas ? `${donde}: comprueba con la hoja que ${medidas.largo.toLocaleString('es-ES')} × ${medidas.ancho.toLocaleString('es-ES')} cm es la lona hecha y que es un rectángulo.`
      : `${donde}: escribe las medidas de la hoja; el texto del pedido no las deja claras.`);
    if (/\bGOMA\b/i.test(texto)) avisos.push(`${donde}: el pedido habla de goma. Si va así, cámbialo en «Amarre».`);
    if (/\bREJILLA\b/i.test(texto)) avisos.push(`${donde}: el pedido lleva rejilla. Ponla en la ficha con las medidas de la hoja.`);
    const entera = Number.isInteger(linea.cantidad) && linea.cantidad >= 1 && linea.cantidad <= MAXIMO_LONAS;
    if (!entera) avisos.push(`${donde}: el pedido pone ${linea.cantidad.toLocaleString('es-ES')} unidades. Añade las lonas que falten.`);
    for (let i = 0; i < (entera ? linea.cantidad : 1); i++) { lonas.push(structuredClone(ficha)); textos.push(texto); }
  }
  return { lonas, textos, avisos };
}
