import { nuevaPuertaDeCliente } from './nuevaPuertaCliente.ts';
import type { LineaPuertaRps } from './rps.ts';
import { tubosPorTramoMaximo } from './tgm.ts';
import type { Puerta } from './tipos.ts';

// Alvarellos pide las lonas enrollables con tres artículos distintos y escribe la medida de varias maneras:
// «MEDIDAS 466,3 X 335,2 CM», «MEDIAS 614,7 X…» o «PARA ESTRUCTURA DE 333 X 339,2 CM» (AR2606134, 6135 y 6015).
const ARTICULOS = ['PUERTAENR', 'LONAEC', 'LCERRTEXTIL'];
const numero = (texto: string) => Number(texto.replace(',', '.'));
/** Lo que traen las ocho hojas vistas: 70 de alto, que es el corte del cristal (medio rollo de 140), en el segundo tramo desde abajo. */
export const VENTANA_HABITUAL = { alto: 70, tramo: 2 } as const;
const FRENTE_MAXIMO = 1500; // cm; más ancha ya no es esta puerta: la de 22,80 m del AR2606135 lleva tubos de Ø60 y otra confección.

export function alvarellosDesdeRps(l: LineaPuertaRps): { puerta?: Puerta; avisos: string[] } | null {
  const articulo = l.articulo.trim().toUpperCase(), of = l.of.trim();
  const texto = `${l.descripcion} ${l.comentario}`.replace(/\s+/g, ' ').trim();
  if (!ARTICULOS.includes(articulo) || !/ENTRADAS? DE TUBO/i.test(texto)) return null;
  const pvc = !/REJILLA/i.test(texto);

  const avisos: string[] = [];
  const m = /(\d+(?:[.,]\d+)?)\s*(?:CM)?\s*[X×]\s*(\d+(?:[.,]\d+)?)/i.exec(texto);
  const leido = m ? numero(m[1]) : 0, alto = m ? numero(m[2]) : 0;
  if (leido > FRENTE_MAXIMO)
    return { avisos: [`OF ${of}: en RPS el frente pone ${m![1]} cm. Tan ancha no es una puerta de Ø90: mira la hoja del pedido y hazla a mano.`] };
  if (!m) avisos.push(`OF ${of}: el pedido no trae la medida. Escribe el frente y el alto.`);
  // RPS unas veces trae el alto total (AR2606134) y otras el del hueco (AR2606015), y nunca los tubos.
  else avisos.push(`OF ${of}: mira en la hoja si ${m[2]} es el alto total o el del hueco, y cuántos tubos lleva. Si es el del hueco, escribe el añadido para enrollar.`);
  if (/ROTULACI[OÓ]N/i.test(texto)) avisos.push(`OF ${of}: lleva rotulación, que la web no dibuja.`);
  // En PVC se escriben «VENTANA EN PVC TRANSPARENTE Y FUELLE INFERIOR» y, a veces, lo que cuelga: «FALDILLA FUELLE … DE 15 CM».
  const conVentana = pvc && /VENTANA/i.test(texto), conFuelle = /FALDILLA|FUELLE/i.test(texto);
  const cuelga = /(?:FALDILLA|FUELLE)[^,.]*?\bDE\s+(\d+(?:[.,]\d+)?)\s*CM/i.exec(texto);
  if (conVentana) avisos.push(`OF ${of}: lleva ventana y RPS no trae su medida. Escribe el ancho y mira en la hoja el alto y el tramo.`);
  if (pvc && conFuelle && !cuelga) avisos.push(`OF ${of}: lleva fuelle. Escribe cuánto cuelga, como en la hoja.`);
  if (!pvc && conFuelle) avisos.push(`OF ${of}: lleva faldilla. Pon cuánto cuelga en «Faldilla».`);

  const base = nuevaPuertaDeCliente('alvarellos', pvc ? 'enrollable-pvc' : 'enrollable');
  // «COLOR GRIS OSCURO 7016» es el GRIS 7016 del almacén.
  const color = /COLOR\s+([^.,]+)/i.exec(texto)?.[1].replace(/\s+INCLUYE.*$/i, '').replace(/\s+(?:OSCURO|CLARO)(?=\s+\d{4})/i, '').trim().toUpperCase();
  const gramaje = /PVC\s+(650|900)/i.exec(texto)?.[1];
  return { avisos, puerta: {
    ...base, frente: leido, alto, of, observaciones: l.comentario.trim(),
    articuloOrigen: articulo === 'PUERTAENR' ? 'PUERTAENR' : '',
    cantidad: Number.isInteger(l.cantidad) && l.cantidad >= 1 && l.cantidad <= 50 ? l.cantidad : 1,
    ...(/REJILLA\s+(?:DE\s+)?(?:PRIMERA|1[ªA])/i.test(texto) ? { material: 'REJILLA 1ª' } : {}),
    ...(pvc && color ? { color } : {}), ...(pvc && gramaje ? { material: `LAC${gramaje}` } : {}),
    tgm: { ...base.tgm!, altoHueco: alto, nTubos: tubosPorTramoMaximo(base, alto),
      ...(pvc && gramaje ? { materialEt: gramaje === '900' ? 'LAC900' as const : 'LAC650' as const } : {}),
      ...(conVentana ? { ventana: { ancho: 0, ...VENTANA_HABITUAL } } : {}),
      ...(pvc && conFuelle ? { faldilla: cuelga ? numero(cuelga[1]) : 0 } : {}) },
  } };
}
