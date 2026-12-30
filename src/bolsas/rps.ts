import type { FichaBolsa, LonaBolsa } from './ficha.ts';
import { AZUL_5002, AZUL_EUROPA } from './lonas.ts';
import { patronDePedido } from './patron.ts';
import { leerReferencia, nombreReferencia } from './referencia.ts';
import type { Patron } from './tipos.ts';

export interface LineaRps { articulo: string; cantidad: number; descripcion: string; comentario: string; of: string }
/** Lo que no es una bolsa: no entra en el corte y se enseña aparte. */
export type LineaFuera = Omit<LineaRps, 'comentario'>;
export interface BolsasRps { bolsas: FichaBolsa[]; fuera: LineaFuera[]; patron: { patron: Patron; motivo: string }; avisos: string[] }

/** Solo los azules tienen una lona segura. De los demás colores hay varias de 900: la elige quien plantea. */
function lonaDeTexto(texto: string): LonaBolsa | null {
  if (/AZUL\s*(EUROPA|941)/i.test(texto)) return AZUL_EUROPA;
  if (/AZUL\s*(RAL\s*)?5002/i.test(texto)) return AZUL_5002;
  return /\bAZUL\b(?!\s*(CLARO|OSCURO|MARINO|CORTIZO|RAL|\d))/i.test(texto) ? AZUL_EUROPA : null;
}

/** Lo que pide el pedido, para elegir la lona sin tener que ir a RPS a leerlo. */
function colorDeTexto(texto: string): string {
  const color = /\bCOLOR\s+([A-ZÁÉÍÓÚÑ]+(?:\s+(?:CLAR[OA]|OSCUR[OA]|MARINO|CORTIZO|RAL))*(?:\s*\d{1,4})?)/i.exec(texto)?.[1];
  return color ? `el pedido pide color ${color.toUpperCase()}.` : 'el pedido no dice el color.';
}

export function bolsasDesdeRps(lineas: LineaRps[], cliente: string): BolsasRps {
  const patron = patronDePedido({ cliente, textos: lineas.map(l => l.comentario) });
  const bolsas: FichaBolsa[] = [], fuera: LineaFuera[] = [], avisos: string[] = [];
  for (const { articulo, cantidad, descripcion, comentario, of } of lineas) {
    const referencia = leerReferencia(articulo);
    if (!referencia) { if (articulo.trim()) fuera.push({ articulo: articulo.trim(), cantidad, descripcion: descripcion.trim(), of: of.trim() }); continue; }
    const nombre = nombreReferencia(referencia), lona = lonaDeTexto(comentario), entera = Number.isInteger(cantidad) && cantidad >= 1;
    if (!lona) avisos.push(`${nombre}: ${colorDeTexto(comentario)}`);
    if (!entera) avisos.push(`${nombre}: el pedido pone ${cantidad.toLocaleString('es-ES')} unidades. Revisa la cantidad.`);
    bolsas.push({ of: of.trim(), articulo: articulo.trim().toUpperCase(), cantidad: entera ? cantidad : Math.max(1, Math.floor(cantidad) || 1), patron: patron.patron,
      lona: lona ? { ...lona } : { codigo: '', nombre: '' } });
  }
  return { bolsas, fuera, patron, avisos };
}
